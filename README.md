# fit-track

Aplicativo Android para registrar treinos de musculação: fichas com variações, séries de aquecimento e de trabalho, carga e repetições de cada série. Tudo fica guardado no próprio aparelho, sem conta, sem nuvem e sem internet.

![Registro de uma série, com a barra de anilhas](docs/superpowers/specs/telas/10-treino-estilo-final.png)

## Estado do projeto

Em construção, na entrega 1 de 4:

1. Base do app, exercícios e fichas
2. Registro do treino
3. Planejamento e calendário
4. Análises

## Requisitos

- Node 20 ou superior e pnpm
- JDK 17
- Android SDK com `platform-tools`, `platforms;android-36` e `build-tools` 36

## Preparar o ambiente

```bash
bash scripts/check-env.sh
```

O script imprime `ok` ou `FALTA` para cada requisito e sai com erro se algum estiver faltando.

## Desenho

- [Documento de desenho](docs/superpowers/specs/2026-11-30-fit-track-design.md): as regras de comportamento do app.
- [Telas](docs/superpowers/specs/telas/README.md): o desenho de cada tela e do ícone.
- [Planos de implementação](docs/superpowers/plans/): um por entrega.

## Licença

[MIT](LICENSE)
