import { useCallback, useEffect, useRef, useState } from 'react';

import type { Hello } from '@/domain/computer/protocol';

import { suggestName } from '../data/names';
import { openCopy } from '../data/openCopy';
import { browserPeer } from '../link/browserPeer';
import {
  CopyRefused,
  Receiver,
  type Decision,
  type LinkState,
  type ReceiverDeps,
} from '../link/receiver';
import { roomApi } from '../link/roomApi';
import { useData } from './DataProvider';

/** A phone that is not the one kept here, waiting for the user's answer (mockups 286 and 287). */
export type Pending = {
  phone: Hello;
  /** The user on the screen now, whose name the warning says. */
  currentName: string;
  /** A name already here is the same: the warning offers a numbered one (287). */
  sameName: boolean;
  suggested: string;
  answer: (decision: Decision) => void;
};

/**
 * One try at linking a phone: its state for the screen, its log, the phone waiting for an answer,
 * and "Tentar de novo". `onDone` runs when a copy is kept.
 */
export function useLink(onDone: (userId: string) => void, deps?: Partial<ReceiverDeps>) {
  const data = useData();
  const dataRef = useRef(data);
  const doneRef = useRef(onDone);
  useEffect(() => {
    dataRef.current = data;
    doneRef.current = onDone;
  });
  const [state, setState] = useState<LinkState>({ step: 'starting' });
  /** The last QR shown, kept faded under "Ligando" and "Não deu para ligar". */
  const [link, setLink] = useState<string | null>(null);
  /** When the copy was kept, for "do celular, hoje às HH:MM". */
  const [doneAt, setDoneAt] = useState<number | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [attempt, setAttempt] = useState(0);
  const receiverRef = useRef<Receiver | null>(null);

  useEffect(() => {
    const receiver = new Receiver({
      api: roomApi(),
      createPeer: browserPeer,
      decide: (phone) => {
        const { users, current } = dataRef.current;
        if (users.length === 0 || users.some((user) => user.id === phone.identity)) {
          return Promise.resolve({ go: true });
        }
        const names = users.map((user) => user.name);
        return new Promise<Decision>((resolve) => {
          setPending({
            phone,
            currentName: current?.name ?? users[0]!.name,
            sameName: names.includes(phone.name.trim()),
            suggested: suggestName(phone.name, names),
            answer: (decision) => {
              setPending(null);
              resolve(decision);
            },
          });
        });
      },
      keep: async (bytes, phone, name) => {
        const { sqlJs, store } = dataRef.current;
        const copy = openCopy(sqlJs, bytes);
        if (!copy.ok) {
          throw new CopyRefused(copy.reason === 'newer' ? 'newer-app' : copy.reason, copy.detail);
        }
        try {
          if (copy.identity !== phone.identity) throw new CopyRefused('other', 'identity differs');
          const user = await store.saveCopy(
            copy,
            { identity: phone.identity, phoneName: name ?? phone.name },
            Date.now(),
          );
          return user.id;
        } finally {
          copy.client.close();
        }
      },
      ...deps,
    });
    receiverRef.current = receiver;
    const unsubscribe = receiver.subscribe((next) => {
      setState(next);
      if (next.step === 'waiting') setLink(next.link);
      if (next.step === 'done') {
        setDoneAt(Date.now());
        void dataRef.current.reload(next.userId).then(() => doneRef.current(next.userId));
      }
    });
    void receiver.start();
    return () => {
      unsubscribe();
      receiver.stop();
      setPending(null);
    };
    // A new receiver for each attempt; deps are fixed for the life of the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ step: 'starting' });
    setAttempt((value) => value + 1);
  }, []);
  const log = useCallback(() => receiverRef.current?.log() ?? '', []);

  return { state, link, doneAt, pending, retry, log };
}
