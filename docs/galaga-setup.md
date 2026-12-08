# Galaga no README — configuração

## Arquivos

- `scripts/generate_galaga.mjs` — gerador (Node 20+, sem dependências)
- `.github/workflows/galaga.yml` — executa todo dia às 06:00 UTC e a cada push em `main`
- `galaga-profile.svg` — artefato gerado
- `galaga-preview.html` — prévia local

## Permissões

1. No repositório: **Settings → Actions → General → Workflow permissions**.
2. Marque **Read and write permissions**.
3. Salve. O `GITHUB_TOKEN` já é injetado pelo workflow; não crie PAT.

## Como funciona

O script consulta a API REST do GitHub para listar até 6 repositórios públicos do perfil e a linguagem dominante de cada um. Cada linguagem vira a cor de um sprite; o nome do repo aparece abaixo dele. Sem token ou sem rede, usa uma lista fixa e o SVG ainda é gerado.

Por padrão `tbh-auto` é ignorado (variável `EXCLUDE_REPOS`, lista separada por vírgulas). Para incluir todos: `EXCLUDE_REPOS="" node scripts/generate_galaga.mjs`.

A animação usa **SMIL** (`<animate>` e `<animateTransform>`), que é o que sobrevive quando o SVG é exibido como imagem no README do GitHub. Não há JavaScript, CSS externo, fontes externas nem imagens externas. O primeiro quadro já é uma cena completa, então funciona mesmo em leitores que mostram só o frame estático.

## Snippet para o README

```markdown
![Galaga Animation](https://raw.githubusercontent.com/Hi1GH/Hi1GH/main/galaga-profile.svg)
```

Ajuste `Hi1GH/Hi1GH` e `main` se o repositório de perfil tiver outro nome ou branch.

## Publicar em branch separada (opcional)

Se preferir manter o SVG na branch `output`, troque a etapa final do workflow por:

```yaml
      - name: Publicar na branch output
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git checkout -B output
          git add -f galaga-profile.svg
          git commit -m "chore: atualiza animação galaga [skip ci]" || exit 0
          git push --force origin output
```

E use no README:

```markdown
![Galaga Animation](https://raw.githubusercontent.com/Hi1GH/Hi1GH/output/galaga-profile.svg)
```

## Cache do GitHub

O GitHub proxya imagens externas e pode manter a versão antiga por algumas horas. Se quiser forçar a atualização, acrescente um query string diferente no fim da URL do README.

## Testar localmente

```sh
node scripts/generate_galaga.mjs
```

Abra `galaga-preview.html` no navegador. Para validar o XML:

```sh
python -c "import xml.etree.ElementTree as ET; ET.parse('galaga-profile.svg'); print('SVG válido')"
```
