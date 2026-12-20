# Notes for agents

- Adding life, light or weather to a scene, or starting a new one: read [REALISM-GUIDE.md](REALISM-GUIDE.md) first.
- Run every render under a memory cap: `systemd-run --user --scope -q -p MemoryMax=8G -p MemorySwapMax=0 …`. An uncapped 4K loop has crashed this computer.
- Push, install or deploy only when the user asks.
