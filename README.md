# Mestre da Loteria — Sorte Certa

Site estatico para GitHub Pages (branch main / pasta docs).

## Atualizacao automatica (CAIXA oficial)
O workflow `.github/workflows/update-caixa.yml` baixa os resultados oficiais da CAIXA e atualiza:
- `docs/api/megasena/latest.json` e `docs/api/megasena/history.json`
- `docs/api/lotofacil/latest.json` e `docs/api/lotofacil/history.json`

## GitHub Pages
Settings → Pages → Deploy from a branch → Branch: `main` → Folder: `/docs`.
