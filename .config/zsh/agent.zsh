# Command guard for agent shells. Claude Code, Codex, OpenCode, and Pi all run
# their commands through this zsh, so these functions refuse what the global
# instructions forbid and name the replacement, the same way in every agent.
#
# A function acts only on a command an agent typed: the shell is not
# interactive, an agent marker is set (CLAUDECODE, CODEX_THREAD_ID, or
# DOTFILES_AGENT_SHELL from agent/zsh), and no other function is the caller. The
# user's terminal, plugins, and the functions in this directory keep the plain
# tools. The check runs at call time and everything it needs lives inside the
# functions, because agent shell snapshots keep functions but drop unexported
# variables. Scripts run in their own process and never see these functions,
# and `command <tool>` skips one on purpose.
#
# Claude Code replaces grep with its own function after loading the snapshot,
# so the grep rule does not reach its shells.

# Succeeds when the calling guard function was typed by an agent.
function _agent_guard_active {
  [[ ! -o interactive && -n ${CLAUDECODE-}${CODEX_THREAD_ID-}${DOTFILES_AGENT_SHELL-} ]] || return 1
  # funcstack holds this helper, the guard function, then its callers. `(eval)`
  # and sourced files appear there too and are not functions.
  local caller
  for caller in ${funcstack[3,-1]}; do
    (( ${+functions[$caller]} )) && return 1
  done
  return 0
}

# Prints why a command was refused and what to run instead.
function _agent_guard_deny {
  print -u2 -r -- "agent guard: $1"
  return 1
}

# Succeeds when an option before `--` matches a pattern.
# Usage: _agent_guard_has_option <pattern> [args...]
function _agent_guard_has_option {
  emulate -L zsh
  setopt extendedglob
  local pattern=$1 arg
  shift
  for arg; do
    [[ $arg == -- ]] && return 1
    [[ $arg == ${~pattern} ]] && return 0
  done
  return 1
}

# Succeeds when a search would walk the working tree, which FFF indexes: a
# directory operand inside $PWD, or no path operand where the tool then walks
# the directory. Without a path operand rg reads stdin when that is a pipe or a
# file; a recursive grep walks the directory either way.
# Usage: _agent_guard_walks_tree <rg|grep> <options taking a value> [args...]
function _agent_guard_walks_tree {
  emulate -L zsh
  setopt extendedglob
  local tool=$1 value_options=$2 arg
  local -i options=1 skip=0 has_pattern=0
  local -a operands
  shift 2
  for arg; do
    if (( skip )); then
      skip=0
    elif (( options )) && [[ $arg == -?* ]]; then
      [[ $arg == -- ]] && options=0
      # -e and -f carry the pattern, so no operand is one.
      [[ $arg == (-[ef]*|--(regexp|file)(|=*)) ]] && has_pattern=1
      [[ $arg == ${~value_options} ]] && skip=1
    else
      operands+=("$arg")
    fi
  done
  (( has_pattern || ${#operands} == 0 )) || shift operands

  if (( ${#operands} == 0 )); then
    [[ $tool == rg && ( -p /dev/stdin || -f /dev/stdin ) ]] && return 1
    return 0
  fi
  for arg in $operands; do
    [[ -d $arg && ${arg:A}/ == ${PWD:A}/* ]] && return 0
  done
  return 1
}

# Delete through the trash: `rf` is this machine's alias for it. `rm -- <file>`
# stays for task-owned files under the temporary directory, which must not land
# there (see 1password-handoff).
function rm {
  if _agent_guard_active; then
    emulate -L zsh
    local arg temp=${${TMPDIR:-/tmp}:A}
    local -i allowed=0
    if [[ ${1-} == -- ]] && (( $# > 1 )); then
      allowed=1
      for arg in "${@:2}"; do
        [[ ${arg:A} == ($temp|/private/tmp|/tmp)/* ]] || allowed=0
      done
    fi
    if (( ! allowed )); then
      _agent_guard_deny 'delete with `rf <path>` (trash); `rm -- <file>` only for a task-owned file under the temporary directory'
      return
    fi
  fi
  command rm "$@"
}

# `rf` exists only on this machine. On another host rm is the way to delete,
# and it is permanent, so the user confirms the paths first. `docker rm`,
# `git rm`, and the like remove other things. aliases.zsh aliases ssh, and an
# alias wins over a function: fold the alias into the function body and drop it.
functions[ssh]="
  if _agent_guard_active; then
    emulate -L zsh
    local -a words=(\${(z)*})
    local -i index
    for index in {1..\${#words}}; do
      if [[ \${words[index]:t} == rm && \${words[index-1]-} != (docker|compose|podman|kubectl|git|image|container|volume|network) ]]; then
        _agent_guard_deny '\`rf\` exists only on this machine, and rm on another host is permanent: have the user confirm the exact paths, then rerun with \`command ssh\`'
        return
      fi
    done
  fi
  ${aliases[ssh]:-command ssh} \"\$@\"
"
unalias ssh 2>/dev/null

# rg gets its default flags from an alias too.
functions[rg]="
  if _agent_guard_active &&
    ! _agent_guard_has_option '(--files|--no-ignore*|-u##|--unrestricted|--version|--help|-V|-h|--type-list)' \"\$@\" &&
    _agent_guard_walks_tree rg '(-[ABCEMTdefgjmrt]|--(regexp|file|glob|iglob|type|type-not|max-count|max-depth|context|after-context|before-context|threads|replace|sort|sortr|color|colors|encoding|max-columns|max-filesize|ignore-file))' \"\$@\"; then
    _agent_guard_deny 'search the working tree with FFF (grep, multi_grep, find_files) or ast-grep for code shape; git grep <ref> for other refs; rg stays for paths outside the tree and --no-ignore'
    return
  fi
  ${aliases[rg]:-command rg} \"\$@\"
"
unalias rg 2>/dev/null

# Option values attached to A B C D d e f m may hold an r, so a cluster counts
# only up to the first of them.
function grep {
  if _agent_guard_active &&
    _agent_guard_has_option '(--recursive|--dereference-recursive|-[^-ABCDdefm]#[rR]*)' "$@" &&
    ! _agent_guard_has_option '(--version|--help)' "$@" &&
    _agent_guard_walks_tree grep '(-[ABCDdefm]|--(regexp|file|include|exclude|exclude-dir|max-count|context|after-context|before-context|binary-files|devices|directories|label))' "$@"; then
    _agent_guard_deny 'search the working tree with FFF (grep, multi_grep, find_files) or ast-grep for code shape; git grep <ref> for other refs'
    return
  fi
  command grep "$@"
}

function sed {
  if _agent_guard_active && _agent_guard_has_option '(--in-place*|-[nErsuzal]#[iI]*)' "$@"; then
    _agent_guard_deny 'edit files with the native edit tool, or ast-grep -r <rewrite> -U for a codemod; `command sed -i` only for a machine-owned output'
    return
  fi
  command sed "$@"
}

function perl {
  if _agent_guard_active && _agent_guard_has_option '-[0-9acnlpsSuUwWXtT]#i*' "$@"; then
    _agent_guard_deny 'edit files with the native edit tool, or ast-grep -r <rewrite> -U for a codemod; `command perl -i` only for a machine-owned output'
    return
  fi
  command perl "$@"
}
