// Shell completion scripts generated from the CLI's public command surface.
import { engineList } from './registry.js';

export const COMPLETION_SHELLS = ['bash', 'zsh', 'fish'];

const COMMANDS = [
  'help', 'ls', 'list', 'berths', 'remote', 'available', 'install', 'i', 'use', 'current',
  'start', 'up', 'stop', 'down', 'restart', 'status', 'logs', 'log', 'config', 'port',
  'autostart', 'boot', 'auth', 'backup', 'restore', 'rm', 'uninstall', 'remove', 'which',
  'exec', 'shim-exec', 'shims', 'shellenv', 'env', 'doctor', 'about', 'changelog', 'changes',
  'upgrade', 'update', 'menu', 'tui', 'ui', 'version', '--version',
];

const ENGINE_COMMANDS = [
  'install', 'i', 'use', 'start', 'up', 'stop', 'down', 'restart', 'status', 'logs', 'log',
  'config', 'port', 'autostart', 'boot', 'auth', 'backup', 'restore', 'rm', 'uninstall',
  'remove', 'which', 'exec',
];

const FLAGS = [
  '--json', '--force', '--all', '--purge', '--use', '--no-use', '--major', '--installed',
  '--port', '--file', '--version', '--lines', '--limit', '--user', '--password', '--java',
  '--offline', '--format', '--help',
];

const engines = engineList.map(({ key }) => key);

function words(values) {
  return values.join(' ');
}

function zshArray(name, values) {
  return `  local -a ${name}\n  ${name}=(${values.join(' ')})`;
}

const SCRIPTS = {
  bash: () => `# bash completion for marina
_marina_completion() {
  local cur="\${COMP_WORDS[COMP_CWORD]}"
  local commands="${words(COMMANDS)}"
  local engines="${words(engines)}"
  local flags="${words(FLAGS)}"
  case "\${COMP_WORDS[COMP_CWORD-1]}" in
    ${words(ENGINE_COMMANDS).split(' ').join('|')})
      COMPREPLY=( $(compgen -W "$engines" -- "$cur") )
      ;;
    *)
      COMPREPLY=( $(compgen -W "$commands $flags" -- "$cur") )
      ;;
  esac
}
complete -F _marina_completion marina
`,

  zsh: () => `#compdef marina
_marina() {
${zshArray('commands', COMMANDS)}
${zshArray('engines', engines)}
${zshArray('flags', FLAGS)}
  if [[ "\$words[CURRENT]" == -* ]]; then
    _describe -t flags 'marina flag' flags
    return
  fi
  if (( CURRENT == 2 )); then
    _describe -t commands 'marina command' commands
    return
  fi
  case "\$words[2]" in
    ${ENGINE_COMMANDS.join('|')})
      _describe -t engines 'engine' engines
      ;;
  esac
}
compdef _marina marina
`,

  fish: () => `# fish completion for marina
complete -c marina -n '__fish_use_subcommand' -a '${words(COMMANDS)}' -d 'marina command'
complete -c marina -n '__fish_use_subcommand' -a '${words(FLAGS)}' -d 'marina flag'
complete -c marina -n '__fish_seen_subcommand_from ${words(ENGINE_COMMANDS)}' -a '${words(engines)}' -d 'database engine'
`,
};

export function completionScript(shell) {
  if (!Object.hasOwn(SCRIPTS, shell)) {
    throw new Error(`unknown shell "${shell}" (supported: ${COMPLETION_SHELLS.join(', ')})`);
  }
  return SCRIPTS[shell]();
}
