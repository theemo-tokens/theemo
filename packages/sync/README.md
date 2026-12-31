# `@theemo/sync`

Synchronizes tokens from one tool to another

## Installation

```sh
pnpm add -D @theemo/sync
```

## Debugging a sync

Set `debug: true` in the sync config (or run `theemo sync --debug`) to record
every step and open the devtools UI at `http://localhost:9876`: the pipeline
with each step's token changes, and a per-token view showing the final token
and how every step came to be. Further syncs can be triggered from the UI.

## Documentation

- [Sync](https://theemo.io/sync)
- [Sync Debug](https://theemo.io/sync/debug)
