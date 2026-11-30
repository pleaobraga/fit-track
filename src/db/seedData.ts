/** Built-in muscle groups and exercises (design spec, Anexo A), in display order. */
export type SeedExercise = { name: string; seedKey: string };
export type SeedGroup = { name: string; seedKey: string; exercises: SeedExercise[] };

// Seed keys are literals on purpose: they are stored in `appliedSeeds` and must never
// change, even if the text-normalizing helper does. Convention: `group:` or `exercise:`
// plus the lowercase, accent-free, single-spaced name.

export const SEED_GROUPS: SeedGroup[] = [
  {
    name: 'Peito',
    seedKey: 'group:peito',
    exercises: [
      { name: 'Supino reto com halteres', seedKey: 'exercise:supino reto com halteres' },
      { name: 'Supino inclinado com halteres', seedKey: 'exercise:supino inclinado com halteres' },
      { name: 'Supino na máquina', seedKey: 'exercise:supino na maquina' },
      { name: 'Crucifixo com halteres', seedKey: 'exercise:crucifixo com halteres' },
      {
        name: 'Crucifixo inclinado com halteres',
        seedKey: 'exercise:crucifixo inclinado com halteres',
      },
      { name: 'Crucifixo na máquina', seedKey: 'exercise:crucifixo na maquina' },
      { name: 'Voador', seedKey: 'exercise:voador' },
      { name: 'Crossover na polia', seedKey: 'exercise:crossover na polia' },
      { name: 'Flexão de braço', seedKey: 'exercise:flexao de braco' },
    ],
  },
  {
    name: 'Costas',
    seedKey: 'group:costas',
    exercises: [
      { name: 'Puxada alta pela frente', seedKey: 'exercise:puxada alta pela frente' },
      {
        name: 'Puxada alta com pegada supinada',
        seedKey: 'exercise:puxada alta com pegada supinada',
      },
      { name: 'Puxada com triângulo', seedKey: 'exercise:puxada com triangulo' },
      { name: 'Barra fixa', seedKey: 'exercise:barra fixa' },
      { name: 'Remada curvada com barra', seedKey: 'exercise:remada curvada com barra' },
      { name: 'Remada unilateral com halter', seedKey: 'exercise:remada unilateral com halter' },
      { name: 'Remada baixa na polia', seedKey: 'exercise:remada baixa na polia' },
      { name: 'Remada baixa articulada', seedKey: 'exercise:remada baixa articulada' },
      { name: 'Remada alta articulada', seedKey: 'exercise:remada alta articulada' },
      { name: 'Remada na máquina', seedKey: 'exercise:remada na maquina' },
      { name: 'Remada cavalinho', seedKey: 'exercise:remada cavalinho' },
      { name: 'Pulldown com corda', seedKey: 'exercise:pulldown com corda' },
      { name: 'Pulldown com barra', seedKey: 'exercise:pulldown com barra' },
    ],
  },
  {
    name: 'Ombros',
    seedKey: 'group:ombros',
    exercises: [
      { name: 'Desenvolvimento com barra', seedKey: 'exercise:desenvolvimento com barra' },
      { name: 'Desenvolvimento com halteres', seedKey: 'exercise:desenvolvimento com halteres' },
      { name: 'Desenvolvimento na máquina', seedKey: 'exercise:desenvolvimento na maquina' },
      { name: 'Desenvolvimento Arnold', seedKey: 'exercise:desenvolvimento arnold' },
      { name: 'Elevação lateral com halteres', seedKey: 'exercise:elevacao lateral com halteres' },
      { name: 'Elevação lateral na polia', seedKey: 'exercise:elevacao lateral na polia' },
      {
        name: 'Elevação lateral na máquina articulada',
        seedKey: 'exercise:elevacao lateral na maquina articulada',
      },
      { name: 'Elevação frontal com halteres', seedKey: 'exercise:elevacao frontal com halteres' },
      {
        name: 'Crucifixo invertido com halteres',
        seedKey: 'exercise:crucifixo invertido com halteres',
      },
      { name: 'Voador invertido', seedKey: 'exercise:voador invertido' },
      { name: 'Face pull', seedKey: 'exercise:face pull' },
    ],
  },
  {
    name: 'Trapézio',
    seedKey: 'group:trapezio',
    exercises: [
      { name: 'Encolhimento com barra', seedKey: 'exercise:encolhimento com barra' },
      { name: 'Encolhimento com halteres', seedKey: 'exercise:encolhimento com halteres' },
      { name: 'Remada alta', seedKey: 'exercise:remada alta' },
    ],
  },
  {
    name: 'Bíceps',
    seedKey: 'group:biceps',
    exercises: [
      { name: 'Rosca direta com barra', seedKey: 'exercise:rosca direta com barra' },
      { name: 'Rosca direta com barra W', seedKey: 'exercise:rosca direta com barra w' },
      { name: 'Rosca alternada com halteres', seedKey: 'exercise:rosca alternada com halteres' },
      { name: 'Rosca martelo', seedKey: 'exercise:rosca martelo' },
      { name: 'Rosca martelo unilateral', seedKey: 'exercise:rosca martelo unilateral' },
      { name: 'Rosca Scott', seedKey: 'exercise:rosca scott' },
      { name: 'Rosca Scott unilateral', seedKey: 'exercise:rosca scott unilateral' },
      { name: 'Rosca concentrada', seedKey: 'exercise:rosca concentrada' },
      { name: 'Rosca inclinada com halteres', seedKey: 'exercise:rosca inclinada com halteres' },
      { name: 'Rosca na polia baixa', seedKey: 'exercise:rosca na polia baixa' },
    ],
  },
  {
    name: 'Tríceps',
    seedKey: 'group:triceps',
    exercises: [
      { name: 'Tríceps na polia com barra', seedKey: 'exercise:triceps na polia com barra' },
      { name: 'Tríceps na polia com corda', seedKey: 'exercise:triceps na polia com corda' },
      { name: 'Tríceps na polia unilateral', seedKey: 'exercise:triceps na polia unilateral' },
      { name: 'Tríceps testa', seedKey: 'exercise:triceps testa' },
      { name: 'Tríceps francês', seedKey: 'exercise:triceps frances' },
      { name: 'Tríceps coice', seedKey: 'exercise:triceps coice' },
      { name: 'Supino fechado', seedKey: 'exercise:supino fechado' },
      { name: 'Mergulho nas paralelas', seedKey: 'exercise:mergulho nas paralelas' },
      { name: 'Mergulho no banco', seedKey: 'exercise:mergulho no banco' },
    ],
  },
  {
    name: 'Antebraço',
    seedKey: 'group:antebraco',
    exercises: [
      { name: 'Rosca de punho', seedKey: 'exercise:rosca de punho' },
      { name: 'Rosca de punho invertida', seedKey: 'exercise:rosca de punho invertida' },
      { name: 'Rosca inversa', seedKey: 'exercise:rosca inversa' },
    ],
  },
  {
    name: 'Quadríceps',
    seedKey: 'group:quadriceps',
    exercises: [
      { name: 'Agachamento livre', seedKey: 'exercise:agachamento livre' },
      { name: 'Agachamento no Smith', seedKey: 'exercise:agachamento no smith' },
      { name: 'Agachamento hack', seedKey: 'exercise:agachamento hack' },
      { name: 'Agachamento pêndulo', seedKey: 'exercise:agachamento pendulo' },
      { name: 'Agachamento búlgaro', seedKey: 'exercise:agachamento bulgaro' },
      { name: 'Leg press 45°', seedKey: 'exercise:leg press 45°' },
      { name: 'Leg press horizontal', seedKey: 'exercise:leg press horizontal' },
      { name: 'Cadeira extensora', seedKey: 'exercise:cadeira extensora' },
      { name: 'Afundo', seedKey: 'exercise:afundo' },
      { name: 'Passada', seedKey: 'exercise:passada' },
    ],
  },
  {
    name: 'Posterior de coxa',
    seedKey: 'group:posterior de coxa',
    exercises: [
      { name: 'Mesa flexora', seedKey: 'exercise:mesa flexora' },
      { name: 'Cadeira flexora', seedKey: 'exercise:cadeira flexora' },
      { name: 'Flexora em pé unilateral', seedKey: 'exercise:flexora em pe unilateral' },
      { name: 'Stiff', seedKey: 'exercise:stiff' },
    ],
  },
  {
    name: 'Glúteos',
    seedKey: 'group:gluteos',
    exercises: [
      { name: 'Elevação pélvica', seedKey: 'exercise:elevacao pelvica' },
      { name: 'Glúteo na polia', seedKey: 'exercise:gluteo na polia' },
      { name: 'Glúteo na máquina', seedKey: 'exercise:gluteo na maquina' },
      { name: 'Cadeira abdutora', seedKey: 'exercise:cadeira abdutora' },
    ],
  },
  {
    name: 'Panturrilha',
    seedKey: 'group:panturrilha',
    exercises: [
      { name: 'Panturrilha em pé', seedKey: 'exercise:panturrilha em pe' },
      { name: 'Panturrilha em pé unilateral', seedKey: 'exercise:panturrilha em pe unilateral' },
      { name: 'Panturrilha sentado', seedKey: 'exercise:panturrilha sentado' },
      { name: 'Panturrilha no leg press', seedKey: 'exercise:panturrilha no leg press' },
    ],
  },
  {
    name: 'Abdômen',
    seedKey: 'group:abdomen',
    exercises: [
      { name: 'Abdominal supra', seedKey: 'exercise:abdominal supra' },
      { name: 'Abdominal infra', seedKey: 'exercise:abdominal infra' },
      { name: 'Abdominal oblíquo', seedKey: 'exercise:abdominal obliquo' },
      { name: 'Abdominal na máquina', seedKey: 'exercise:abdominal na maquina' },
      { name: 'Abdominal na polia', seedKey: 'exercise:abdominal na polia' },
      { name: 'Elevação de pernas na barra', seedKey: 'exercise:elevacao de pernas na barra' },
    ],
  },
  {
    name: 'Lombar',
    seedKey: 'group:lombar',
    exercises: [
      { name: 'Levantamento terra', seedKey: 'exercise:levantamento terra' },
      { name: 'Hiperextensão lombar', seedKey: 'exercise:hiperextensao lombar' },
      { name: 'Bom dia', seedKey: 'exercise:bom dia' },
      { name: 'Extensão lombar na máquina', seedKey: 'exercise:extensao lombar na maquina' },
    ],
  },
];
