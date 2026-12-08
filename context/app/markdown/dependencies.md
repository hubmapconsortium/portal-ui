# Dependencies

The portal has many dependencies:
Git submodules and Python and NodeJS packages are summarized here;
The services the portal relies on are [listed separately](/services).

## Python packages

`pyproject.toml` dependencies:
```
# Production dependencies
Flask>=3.1.1
Flask[async]>=3.1.1
globus-sdk>=3.59.0
gunicorn>=23.0.0
hubmap-commons>=2.1.20
portal-visualization[full]>=0.5.15
python-frontmatter>=1.1.0
pyyaml>=6.0.2
requests>=2.32.5
udiagent>=0.10.0
udiagent[langfuse]>=0.10.0
whitenoise[brotli]>=6.9.0

# Development dependencies
boto3>=1.39.3
lxml>=6.1.0
pytest-mock>=3.15.1
pytest>=9.0.3
ruff>=0.14.0
```

## NodeJS packages

```
{
"@dagrejs/dagre": "^1.1.8",
"@datapunt/matomo-tracker-js": "^0.5.1",
"@elastic/elasticsearch": "^8.19.2",
"@emotion/react": "^11.14.0",
"@emotion/styled": "^11.14.1",
"@fontsource-variable/inter": "^5.3.0",
"@fontsource-variable/jetbrains-mono": "^5.3.0",
"@hookform/resolvers": "^3.10.0",
"@mui/icons-material": "^9.6.0",
"@mui/lab": "9.0.0-beta.9",
"@mui/material": "^9.6.0",
"@mui/system": "^9.6.0",
"@mui/x-date-pickers": "^9.18.0",
"@react-spring/web": "^10.1.2",
"@react-three/xr": "^6.6.32",
"@tanstack/react-virtual": "^3.14.31",
"@visx/axis": "^3.12.0",
"@visx/event": "^3.12.0",
"@visx/grid": "^3.12.0",
"@visx/group": "^3.12.0",
"@visx/legend": "^3.12.0",
"@visx/responsive": "^3.12.0",
"@visx/scale": "^3.12.0",
"@visx/shape": "^3.12.0",
"@visx/text": "^3.12.0",
"@visx/tooltip": "^3.12.0",
"@xyflow/react": "^12.12.1",
"d3": "^7.9.2",
"d3-array": "^3.2.5",
"date-fns": "^4.4.0",
"deepmerge": "^4.3.1",
"elastic-builder": "^2.31.1",
"embla-carousel-react": "^8.6.0",
"history": "^5.3.0",
"html-react-parser": "^5.2.17",
"html2canvas": "^1.4.1",
"immer": "^10.2.0",
"isomorphic-dompurify": "^2.36.0",
"lineupjsx": "^4.6.0",
"lz-string": "^1.5.0",
"nuqs": "^2.10.3",
"openkeynav": "^0.1.272",
"pretty-bytes": "^6.1.1",
"react": "^19.2.6",
"react-device-detect": "^2.2.3",
"react-dom": "^19.2.6",
"react-error-boundary": "^6.1.6",
"react-ga4": "^2.1.0",
"react-hook-form": "^7.92.0",
"react-intersection-observer": "^9.16.0",
"react-markdown": "^9.1.0",
"react-pdf": "^9.2.1",
"reactify-wc": "^4.0.0",
"rehype-raw": "^7.0.0",
"scellop": "^0.3.0",
"swr": "^2.5.1",
"udi-yac": "^0.10.0",
"universal-cookie": "^7.2.2",
"use-resize-observer": "^9.1.0",
"uuid": "^14.0.3",
"vega": "^6.4.0",
"vega-embed": "^7.4.0",
"vitessce": "4.3.2",
"zod": "^3.25.76",
"zustand": "^5.1.0"
}
```
