# CLI reference

Run `marina --help` for the full help text. Commands accept `engine`, `engine@major` or `engine@version`.

## Install and switch

| Command | Purpose |
| --- | --- |
| `marina remote [db]` | List published versions for this platform |
| `marina install mysql@8.4` | Install the latest patch in a series |
| `marina install redis@7 --file archive.tar.gz` | Install a local archive |
| `marina use mysql@8.4.11` | Select an installed version |
| `marina current` | Show active versions and project pins |
| `marina ls` | List installed versions and states |
| `marina rm mysql@8.4` | Remove a version, keeping data |

## Lifecycle and inspection

| Command | Purpose |
| --- | --- |
| `marina start mysql@8.4` | Start an instance |
| `marina stop mysql@8.4` | Stop an instance |
| `marina restart mysql@8.4` | Restart an instance |
| `marina up` | Start services declared in `.marinarc` |
| `marina status` | Show state, port and PID |
| `marina logs mysql --lines 100` | Read recent logs |
| `marina exec mysql@8.4 -- -e "select 1"` | Run the matching client |

## Project and environment

| Command | Purpose |
| --- | --- |
| `marina init` | Generate `.marinarc` from project files |
| `marina env --format dotenv` | Print connection URLs as `.env` assignments |
| `marina port mysql 3308` | Change a port |
| `marina auth mysql` | Show stored credentials |
| `marina backup mysql` | Dump an instance with its bundled tool |
| `marina restore mysql file.sql` | Restore from a dump |
| `marina doctor` | Run local checks with repair hints |
| `marina completion bash\|zsh\|fish` | Print a shell completion script |

Most read commands support `--json`. Use `--all` with lifecycle commands to apply an action to every installed engine.
