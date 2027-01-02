# Diagrams

<!-- AI-generated (Claude) -->

The flowcharts on the help page are written in [Mermaid](https://mermaid.js.org) here and rendered to SVG in `docs/img/`, so the page doesn't load a diagram library. After changing one, render it again:

```sh
npx -p @mermaid-js/mermaid-cli mmdc -i diagrams/flow-task.mmd -o docs/img/flow-task.svg -b white
npx -p @mermaid-js/mermaid-cli mmdc -i diagrams/flow-simple.mmd -o docs/img/flow-simple.svg -b white
npx -p @mermaid-js/mermaid-cli mmdc -i diagrams/flow-pin.mmd -o docs/img/flow-pin.svg -b white
```
