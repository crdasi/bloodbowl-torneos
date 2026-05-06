# Calendario Blood Bowl España

Versión con estilo tipo calendario deportivo rectangular, inspirado en una página de schedule, con acento rojo.

## Ejecutar

```bash
npm install
npm run dev
```

## Google Sheets

La app apunta por defecto a:

```txt
https://docs.google.com/spreadsheets/d/1sMqcg91YNulhMzspCSCvRbim8too145uCQyVwOQdn7Q/export?format=csv&gid=0
```

Si no carga, publica la hoja como CSV:

Archivo > Compartir > Publicar en la web > CSV

Luego cambia `VITE_TOURNAMENTS_CSV_URL` en `.env`.

## Aprobación de torneos

Si añades una columna llamada `Aprobado`, solo mostrará las filas con `Sí`.

## Tally

Cambia en `.env`:

```txt
VITE_TALLY_FORM_URL=https://tally.so/r/XXXXXXXX
```

por tu enlace real.
