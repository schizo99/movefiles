# RDT Client move file

A SvelteKit web app for moving files from an RDT Client download directory into categorised destination folders. Designed to be used from both desktop and mobile browsers.

Moves continue on the server after you leave or close the page. Return to the app to see the
latest move's status; wait until the move has started before leaving. Only one move can run at
a time, and deletes are disabled while it is running. The server process must remain running:
restarting it interrupts the move and clears its status. Background status and the one-move
limit apply to a single server process.

## Configuration

The app is configured entirely via environment variables. Create a `.env` file in the project root (or pass them at runtime via Docker) with the following variables:

| Variable                   | Required                   | Description                                                                                                                                                                                                                                      |
| -------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PUBLIC_SHARE`             | Yes                        | Absolute path to the root share directory. The source folder is resolved as `$PUBLIC_SHARE/rdtclient` and destination folders are resolved as siblings of that root.                                                                             |
| `PUBLIC_DEST_DIRS`         | Yes                        | Comma-separated list of destination folder names (relative to `PUBLIC_SHARE`). Example: `UFC,F1,Movies`                                                                                                                                          |
| `PUBLIC_DEST_DIR_PREFIX`   | No                         | Subdirectory under `PUBLIC_SHARE` where destination folders live. Defaults to `tvshows`.                                                                                                                                                         |
| `PUBLIC_SOURCE_DIR_PREFIX` | No                         | Subdirectory under `PUBLIC_SHARE` used as the source folder. Defaults to `rdtclient`.                                                                                                                                                            |
| `ORIGIN`                   | For production when needed | Public URL of the app, including scheme and port (for example `http://localhost:3000`). Set this for direct HTTP access, or configure the SvelteKit adapter-node proxy headers when behind a reverse proxy, so move requests pass origin checks. |

### Example `.env`

```
PUBLIC_SHARE=/mnt/media
PUBLIC_DEST_DIRS=UFC,F1,Movies
```

With the above config:

- **Source** — `/mnt/media/rdtclient`
- **Destinations** — `/mnt/media/UFC`, `/mnt/media/F1`, `/mnt/media/Movies`

## Running with Docker

```bash
docker build -t rdt .
docker run -p 3000:3000 \
  -e PUBLIC_SHARE=/mnt/media \
  -e PUBLIC_DEST_DIRS=UFC,F1,Movies \
  -e ORIGIN=http://localhost:3000 \
  -v /your/media:/mnt/media \
  rdt
```

Use the URL you actually open in the browser as `ORIGIN`, rather than `localhost` when accessing
the app from another device. See the [adapter-node documentation](https://svelte.dev/docs/kit/adapter-node#Environment-variables-ORIGIN-PROTOCOL_HEADER-HOST_HEADER-and-PORT_HEADER)
for reverse-proxy configuration.

## Development

```bash
pnpm install
pnpm dev
```
