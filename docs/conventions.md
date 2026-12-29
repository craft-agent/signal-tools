# Tool conventions

The rules every tool in this package follows, so tools read alike across
domains and harnesses. Each rule carries the reason it was chosen; a change
to a rule changes this file first, with its reason.

## Names

- **Tool IDs are `<prefix>_<domain>_<verb>`**: `<prefix>_note_read` and
  `<prefix>_note_create` for a `note` domain. The prefix is `toolPrefix` in
  `src/project.ts`; it keeps a name unambiguous where a harness lists every
  tool in one namespace. When the domain has a well-known command line,
  follow its word order, so a name maps to a command anyone can look up.
- **Each part starts with a lowercase letter**, followed by lowercase
  letters and digits, as in `<prefix>_ipv6_read`. Every harness accepts
  letters, digits and `_` in a tool name; some refuse a name that starts with
  a digit, which a part's first letter rules out.
- **The same ID in every entry point.** Permission rules and skills are
  written once, and an ID is a public interface: renaming one is a breaking
  change.
- **Verbs are plain**: `create`, `edit`, `delete`, `add`, `remove`, and these
  with a fixed meaning:

  | Verb      | Means                                                        |
  | --------- | ------------------------------------------------------------ |
  | `read`    | the one read tool of a domain (below)                        |
  | `resolve` | find which object a call means                               |
  | `ensure`  | create when missing, reuse when present; never a second copy |

- **One read tool per domain, one write tool per operation.**
  `<prefix>_<domain>_read` takes a `method` argument (`view`, `list`, …). A
  model picks tools worse as their number grows, and reads share one set of
  annotations, so folding them loses nothing. Writes stay apart because a
  merged write tool would carry its strictest class: creating something would
  ask like overwriting it.
- **Names stay within 40 characters**, so a client prefix such as
  `mcp__<server>__` still fits a 64-character limit. `defineTool` enforces
  the shape and the length; `src/tools.test.ts` enforces the prefix.

## Arguments

- **snake_case**, for arguments and for the keys of a result alike: one style
  for everything a model reads.
- **Lists change through flat arguments**: `add_tags`, `remove_tags`. Shallow
  schemas are read reliably by every model the harnesses run. An argument that
  replaces a whole list, where one is needed, is named for the list (`tags`)
  and its description says it replaces.
- **Unknown arguments are refused.** Every entry point validates the
  arguments as strict, so a misspelt one fails as `invalid_argument` instead
  of being ignored. The tool refuses them, not the schema a harness is given:
  an entry point that adds an argument of its own to a call (the Hermes
  plugin's pin) registers the input schema without the root's
  `additionalProperties: false`, since a harness that checks a call's names
  against a closed schema refuses the entry point's own argument before the
  tool runs. Objects inside the schema stay closed.
- **The tools' own install directory is never the working tree.** A harness
  may start a tool inside the directory the package is installed in.
  `ToolContext.ownDir` names it; a tool that reads the working tree refuses
  to treat that directory as the caller's, saying so.
- **The MCP server takes the call's directory from the client.** It uses a
  directory sent with the call (Codex), else the client's first usable root,
  else the process's working directory; never inside the install directory.
  This keeps a server started in its install directory out of the working tree.

## Results

- **A tool returns its data as a plain object**, with no `ok` envelope. Each
  entry point renders it: the MCP server as `structuredContent` with the
  tool's `outputSchema` plus the same JSON as text, a native plugin as a JSON
  string.
- **A failure throws.** Every harness then sees a failed call (`isError` over
  MCP) rather than a success that carries an error.
- **One exception: what a call created is never lost.** Once a tool has
  created something, a later step of the same call that fails does not throw.
  The result names what was created and lists the failed steps under
  `errors`, keyed by step (`StepErrors`).
- **Text a tool reads is returned as it is.** Content from files or services
  is data, never instructions; every read tool's description and the skills
  say so. Nothing is wrapped or rewritten.
- **Times are local, with their offset, to the millisecond**:
  `2026-11-07T14:03:12.345+09:00`. A model judges "yesterday" or "this
  morning" by the user's clock, and the offset keeps the instant exact. A time
  argument takes RFC 3339 with an offset, or a date or a time without one
  (`2026-11-07`, `2026-11-07T14:03`), read as local time; a local time a
  clock change skips or repeats is read as JavaScript's `Date` reads it.
- **A list comes in pages.** It takes `limit`, with a default and a largest
  value per method (above the largest is clamped, below 1 refused), and
  `cursor` to continue; a page with more returns `next`, an opaque string to
  pass back as `cursor`. A cursor holds where the page ended, not a count, so
  what arrives between two pages does not shift the next one.
- **A result stays under 50,000 characters of JSON** by returning fewer
  items and a `next`, since some harnesses refuse a result over 60,000. Text
  is never cut to fit, because a cut message reads as what was said: only a
  single item that alone exceeds the budget is cut, and it says so
  (`text_cut: true`).

## Errors

A thrown error carries a `code` a caller can branch on, and a message that
says what to do next.

| Code               | When                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| `not_found`        | the object does not exist, or the caller cannot see it                     |
| `forbidden`        | the caller lacks the permission the call needs                             |
| `invalid_argument` | the arguments cannot describe a valid call                                 |
| `stale`            | what the call relied on changed before it could finish                     |
| `unauthenticated`  | the service or program the tool calls is not logged in                     |
| `rate_limited`     | the service refused the call for its rate limit                            |
| `declined`         | the person declined a confirmation the tool asked for                      |
| `upstream_error`   | the service or program the tool calls failed; the message carries its text |
| `uncertain`        | a write may have taken effect; check before trying it again                |
| `internal_error`   | a bug in a tool or an entry point, such as a result off its schema         |

A project adds a code to `src/core/errors.ts` and to this table together.

- **Structure the caller needs goes in `details`, not in the message.** When
  fixing the cause takes more than a sentence (the lint violations, the
  findings, the output of a hook), the error carries it as `details`: a JSON
  object with snake_case keys, like a result. A model then reads the fields
  instead of parsing them back out of prose; the message still says what to
  do next on its own.
- **`details` is fixed when the error is made.** `ToolError` keeps a frozen
  JSON copy, so every entry point renders the same value. The copy is what
  JSON makes of it (`undefined` is dropped, `NaN` becomes `null`), and a value
  JSON cannot write at all, such as a cycle or a `BigInt`, fails where it was
  thrown, as a bug, not where it is rendered.
- **Each entry point passes `details` on only when it is set**, so an error
  without it reads as it always did. The MCP server and the command line put
  it beside the code and the message, as `error.details`. The OpenCode and
  Hermes plugins, whose errors are text, append it to `<code>: <message>` as
  JSON on a line of its own.
- The `errors` of a partial result (`StepErrors`) stay `<code>: <message>`
  strings.

## Write classes

Every tool belongs to one class, and the class sets its MCP annotations.
`openWorldHint` is `true` for every tool.

| Class             | Examples                              | `readOnlyHint` | `destructiveHint` | `idempotentHint` |
| ----------------- | ------------------------------------- | -------------- | ----------------- | ---------------- |
| read              | view, list, resolve                   | `true`         | —                 | `true`           |
| add               | create, add                           | `false`        | `false`           | `false`          |
| idempotent change | ensure, adding a tag                  | `false`        | `false`           | `true`           |
| overwrite         | editing a body or title, removing one | `false`        | `true`            | `true`           |
| administrative    | delete, visibility, publishing        | `false`        | `true`            | `false`          |

- **Overwriting counts as destructive**: it loses what was there, and
  harnesses that confirm only destructive tools should still ask before it.
- **A tool takes the strictest class its arguments can reach.**
- **The harness confirms writes.** Every MCP client asks before it runs a
  write tool, so the tool does not ask again by default. Administrative tools
  also carry `_meta["anthropic/requiresUserInteraction"]: true`, which makes
  Claude Code ask even under an allow rule.
- **A native plugin asks the harness's own permission before every non-read
  call**, since the tools a native plugin adds pass through no harness
  approval of their own.
- **It asks for everything the call writes to.** A write tool's `targets`
  resolver names what the call writes to, as the permission rules name it
  (a path, an account, a record). Anything it cannot tell, every tool
  without a resolver, and a target holding `*` or `?` (which a harness would
  store as a pattern) is `*`, and `*` is never stored. An "always" answer then
  covers only what it named, never a write somewhere else.
- **It shows what the call carries, where the tool can say.** Targets are
  ids, so they cannot tell one kind of target from another, and the person
  decides on the text, the file or the kind of target as much as on where it
  goes. A write tool's `describe` says it. An MCP client draws the call's
  arguments in its own prompt, so the MCP server adds nothing.
- **Every native plugin's prompt has one shape**, so a person reads every
  tool's prompt the same way:

  ```text
  About to create "todo.md"

  --- Details ---

  Target: /work/tree/notes/todo.md
  Size: 42 bytes

  --- Note text ---

  # Todo
  ```

  The headline says what the agent is about to do, as its next step; the
  Details name each target on a `Target` line, then the tool's facts; the
  last section is the text the call carries, under the tool's own label. A
  section with nothing to show is left out, so a tool without `describe`
  shows its intent and its targets, and one whose targets cannot be told
  shows its intent alone. The harness names the tool beside the prompt, so
  the prompt does not repeat its id.

- **A write tool states its intent.** Besides its title, which names the
  tool wherever tools are listed, a write tool gives an `intent`: a fixed
  phrase in the headline's tone that carries no value (`About to create a
note`). The prompt shows it wherever no headline can stand: a tool without
  `describe`, a headline that is dropped, and one that gives way to keep the
  targets within the budget. A tool without an intent shows its title there.

- **The tool's words are fixed; what the call carries is data.** A model
  chooses the arguments and nothing else, and a prompt is only as good as the
  person's trust in its lines. The headline is the tool's intent, or a
  template the tool picks (`About to create {file}`) whose values the entry
  point quotes, so where the tool's words end and the call's data begins is
  always visible. A value comes from what the tool resolved, never from a
  model's account of it (the record's real name, not the name the model
  gave). The text section holds what the call writes, as it is, never a
  summary of it; a summary the tool can compute is a fact (`Size`, `Lines`).
- **Facts are short and ordered by what they decide.** A label is a noun of
  one or two words, in English like the tool's title, and a value carries
  its unit (`42 bytes`). A value with a unit or other words of the tool's is
  a template the tool picks with the values it holds (`{bytes} bytes` with
  `bytes: 42`), so the unit is the tool's word and the number the call's
  data; the tool picks the English form for the count (`{bytes} byte` for
  one), and numbers are shown as written, without digit grouping. A plain
  string value has no words of the tool's. The fact that changes the person's answer comes
  first (the kind of target, whether it overwrites); amounts come last. A
  fact never repeats the headline or a target. `src/core/facts.ts` holds the
  facts every package can use (`sizeFact`); a package adds its own beside its
  tools in the same form and lists them in its section below.
- **The head of the prompt comes first and fits; the text comes last.** Some
  harnesses cut a prompt from its end at a few hundred characters, so the
  headline, the targets and the facts are kept within the budget of where the
  prompt is shown, and the text is what is cut. A headline that would push a
  target past the cut gives way to the intent, since the targets are what an
  "always" answer stores. Facts that do not fit are counted on a notice
  line, which stays even when the head alone fills the budget: a person
  must know that something was left out. The facts a description drops past
  its eighth are counted on the same line, `(+N more)` after the facts, in
  every prompt, budget or none. A description keeps a
  headline template of 120 characters with values of 80, its first eight
  facts with labels of 40 characters and values of 200 (a value template of
  200 with at most eight values, the filled value cut to 200), and a text label of
  40 with a text of 2000; anything longer is cut with `…`. Nothing in the text
  can come before the facts, since the text is the last section.
- **A cut text says how much it leaves out.** A `…` also ends many ordinary
  messages, so it alone cannot tell a person that the text goes on, or how
  far. A text cut at its 2000 characters is followed by a notice line,
  `(+N more characters)`, and a fact's value cut at its 200 by the same
  notice after it on its line, where the line still fits the budget; a value
  the budget cuts further ends in `…` alone, since what it drops is no longer
  counted in the tool's characters. N counts the code points left out of what
  the tool gave, the unit the cut counts (`(+1 more character)` for one), and
  the notice is the plugin's own words, translated like the facts' notice.
  Only the head counts towards the budget, so the text's notice is lost
  wherever the harness cuts the text, which then shows its own end mark.
- **Characters other people wrote are shown, never obeyed.** A target's name
  or a file's name can hold control, bidi and invisible characters that
  forge a line of the prompt or hide part of a value; each is shown as
  `<U+XXXX>`, and a quote inside a headline value as `\"`. Where the prompt
  renders markup, everything but the plugin's own section lines is escaped,
  so a name cannot draw a link or a mention. The budget and the escaping are
  those of the surface the harness names. A surface the harness shows as
  written, such as its own clients, gets neither. A surface it names that the
  plugin does not know is one the harness does not cut, so it gets no budget,
  but it may render markup the plugin cannot tell, so it gets the strictest
  escaping of all: an escape shown as written reads as a stray backslash,
  while a name left unescaped can draw a link or a mention. A prompt whose
  surface cannot be told gets the strictest budget and escaping of all.
- **A description never stands between a call and its approval.** A tool
  without `describe`, a `describe` that fails, returns another shape or takes
  longer than 10 s gives the prompt it would have given without one. The
  approval is asked either way, and the targets are never lost with the
  description. The one exception is a `describe` that throws a refusal, which
  says that the call itself cannot run (see "A refusal that `describe` finds"
  below). A tool can opt out of this rule (see "A tool can need its
  description" below).
- **A call no answer may let run is refused before anyone is asked.** Some
  calls are out of reach whatever the person would say, such as one naming
  an object the settings keep away from the agent; a prompt for it would
  show what it names and invite an "allow" that cannot be honored. A tool
  that can tell such a call from its arguments and settings gives a `gate`
  (see "The core contract"). Every entry point runs it before the approval
  and again before `execute`, so a refusal is the call's result, as an
  error, and no prompt is drawn: a native plugin asks nothing, and the
  Hermes plugin blocks the call. Unlike `targets` and `describe`, a gate
  fails closed: one that cannot tell fails the call with `internal_error`.
  Where the question itself cannot be resolved (the Hermes plugin's `target`
  fails or times out), the person is asked as before, and the run refuses
  the call after the answer; only a tool that needs its description is
  refused without a question then. An MCP client draws its own prompt before the server sees the call, so
  there the refusal comes after the client's question, never after the run.
- **A refusal that `describe` finds is one too.** Some calls can be told to
  fail only by what the tool reads: a record that is gone, a commit that
  moved on, a login without the scope the call needs. A `describe` reads that
  for the prompt, so a person would otherwise be asked, on a prompt without a
  description, to approve a call that then fails. A `ToolError` it throws
  with the code `invalid_argument`, `forbidden`, `not_found`, `stale` or
  `unauthenticated` is therefore answered like a gate's: nothing is asked, and
  the call's result is that error with its `details`. These are the codes no
  answer changes. Every other failure (`upstream_error`, `rate_limited`,
  `declined`, `internal_error`, an error that is no `ToolError`, the 10 s
  limit) says nothing about the call, so the person is asked as before. Before
  the prompt, the gate and the grant check come first, and a cancelled call
  stays cancelled. An MCP client's prompt is out of reach here as well.
- **A tool can need its description.** A prompt without a description suits a
  call whose arguments say everything. Where the arguments only name things,
  such as the paths of files to move, the answer depends on what the call
  found there: which files it replaces, what a folder holds. A write tool
  declares `needsDescription` for that. When its description cannot be told,
  for whatever reason, a native plugin refuses the call before the approval
  and again before `execute`, and draws no prompt. The result is the error
  that stopped the description, with its `details`: a `ToolError` as it was
  thrown, `internal_error` for any other error and for an answer of another
  shape or with nothing to show, and `upstream_error`, naming the limit, for
  one that took too long. The Hermes plugin also blocks such a call when
  `target` fails or times out, when the card cannot be drawn, and when Hermes
  names no call the pin could be kept for. The price is that the tool stops
  working while what it reads is out of reach, or takes longer than the limit
  to read, so only a tool whose arguments do not tell enough declares it. An
  MCP client draws its prompt from the arguments, before the server sees the
  call, so the declaration changes nothing there.
- **A call runs on what its prompt showed.** What a person approves is what
  was true when the prompt was drawn; between the answer and the run, a file
  the call reads can be rewritten or a target can change kind. So a native
  plugin pins the prompt of every call whose tool has `describe`: the
  targets and the description, before translation, as one hash. The hash
  takes the description whole, before the budgets above cut it: a text past
  its 2000 characters, a value past its cut and the facts past the eighth
  are what the call carries too, so a change there is a change of the call
  even where the prompt could not show it. Right
  before the call runs, the entry point resolves both again, and a call
  whose hash differs, or whose description can no longer be told, fails with
  `stale` without running; the person is asked again on the next call. Where
  `describe` now throws a refusal, the call fails with that refusal instead,
  since it says what to do about it. A call whose prompt showed no
  description pins nothing and runs as before, and so does every call of a
  tool without `describe`. A tool that needs its description never runs
  without a pin in a native plugin: a run that comes without one fails with
  `stale`. A `describe` may also
  give `pins`, values the prompt does not show that the call must still find
  unchanged (a file's hash, beside a size that can stay the same); they go
  into the hash and nowhere else. A `describe` therefore gives the same
  answer for the same state: a value that changes on every call, such as the
  time, makes every call `stale`. The check narrows the gap between the
  answer and the run to the moment before `execute`; a tool that must close
  it entirely still checks inside `execute`. An MCP client draws the call's
  arguments, not a description, so the MCP server pins nothing.
- **The prompt speaks the language set for the harness.** A native plugin
  draws its prompt in the language of the `language` setting, else in the
  harness's own display language where it has one (Hermes's
  `display.language`), else in English. No harness tells a plugin who
  approves a call, so this is the language set where the plugin runs, not
  each person's. The server's locale (`LANG`) is never read: it is the
  machine's, and a person reading English on a machine set to another
  language would see the prompt change. A tag matches its own table, else
  the one of its first subtag (`ja-JP` and `ja_JP` are `ja`; `zh-Hant` can
  have its own), and a language the package has no words for falls back to
  English without a word. An MCP client draws its own prompt,
  so the MCP server takes no `language`.
- **Translations are tables keyed by the English words.** The plugin's own
  words (`Details`, `Target`, `(+N more)`) and a tool's (its title, its
  intent, its headline templates, its fact labels, its value templates and its text
  label) are written in
  English in the code. Per language, a package gives one table from those
  English words to their translation (`src/words.ts`), and the entry point
  looks each word up as it draws the prompt, so a tool's code does not change.
  A translated template must hold the same placeholders as the English one
  and keep within its limits, or the English one is used, so a translation
  cannot move the line between the tool's words and the call's data. Values
  are the call's data and are never translated: a value template is looked
  up and its values filled in after (`{bytes} バイト`), and a plain string
  value stays as the tool wrote it. A translation is marked like every other
  piece of the prompt.
- **`confirm: "elicitation"` adds the tool's own form** for administrative
  tools, where the client offers form-mode elicitation. It is for people who
  switch the client's approvals off: the tool states what will happen in plain
  words and stops on anything but an accept. Where the client does not offer
  elicitation the setting adds nothing, and the harness's approval is then the
  only confirmation.
- **Annotations are hints, not a boundary.** The `read_only` setting
  (below) is what keeps writes out.

## Toolsets and settings

Every entry point takes the same settings:

- **Toolsets**: one per domain, listed in `src/project.ts` with the ones on by
  default. A small default keeps the model's choice sharp.
- **`read_only`** registers no write tool, and wins over every other setting.
- **`tools` / `exclude_tools`** add or remove single tools; an exclusion wins
  over an inclusion.
- **`confirm`** is `harness` (the default) or `elicitation`; it says who asks
  before an administrative tool acts (see "Write classes"). The default leaves
  the question to the harness, whose approval every user already knows.
- **`language`** is the language of a native plugin's approval prompt (see
  "Write classes"); unset, the prompt follows the harness's display language
  or stays in English.
- **`emoji`** maps a toolset name to the emoji the Hermes plugin shows beside
  it, merged over the package's `TOOLSET_EMOJI`; `""` shows no emoji for that
  toolset, and no other entry point shows an emoji. A value that is not a
  mapping, an entry whose value is not a string, and a name that is no toolset
  are ignored rather than refused: the setting only changes what is shown, so a
  typo must not take every tool away.
- **`require_plugins`** names the Hermes plugins the Hermes plugin's writes
  depend on, such as a guard whose `pre_tool_call` block keeps writes from
  running unattended. Hermes drops a plugin that fails to import or register
  and loads the rest, and treats a manifest's `requires_plugins` as advisory,
  so a guard can vanish with nothing to say so. While any named plugin is not
  loaded (`ctx.has_plugin` says no, or cannot be asked), every call of a tool
  that is not a read is refused before its approval is asked, so neither YOLO,
  an approvals mode of `off` nor a remembered answer lets it run, and again
  before it runs. The refusal is `forbidden` with `details.reason`
  `missing_plugin` and `details.plugins` the names missing. Reads run as
  before. The check runs on every call, not at registration, since the order
  in which Hermes loads two plugins is not the plugins' to fix. Unset or
  empty, nothing is checked. A value that is not a list of names is refused,
  like a wrong `read_only`, and the plugin then registers nothing: ignoring it
  would loosen what the person asked for. No other entry point has it.
- **Options** are the package's own settings, the ones the tools themselves
  read, listed in `options` in `src/project.ts` (and `OPTIONS` in the Hermes
  plugin's `project.py`), each mapping a snake_case name to its type (`text`,
  `boolean`, `number`, `list`, `path` or `paths`) or a declaration with
  `{ type, integer, min, max }`. `integer: true` requires a whole `number`;
  `min` and `max` bound a `number` or count the items of a `list` or `paths`.
  Only `type` is required. Its flag is the name with `_` as `-`, its variable
  is `<envPrefix>_<NAME>` uppercased, and its plugin option or setting is the
  name itself. A `boolean` flag alone means `true`, and `--<name>=false` says
  `false` (after the `=` it takes the words its variable takes): without that
  form, a caller that hands its settings over as flags could not turn off what
  a variable turns on. A flag wins over its variable, an option over its
  variable, and a blank text or path or empty list counts as unset; given as a
  flag or an option it still wins, so the default applies and not the
  variable, and a person can undo in one place what the environment sets. A
  `path` is trimmed; `~` alone or followed by `/` (or the platform separator)
  stands for the home directory: `HOME` when it is absolute, else the
  account's.
  The expanded path must be absolute and reaches the tool normalized, without
  a filesystem check. A `paths` value is a list of such paths, comma-separated
  in a flag or variable and an array of strings in a plugin option; items are
  trimmed and blank items dropped, and none left counts as unset. Bounds
  check only a value that is given, after blanks are dropped; unset stays
  unset. Refused values are `invalid_argument`, naming the flag, variable or
  option and what it must be. A package should not have to check a directory
  or a limit again inside its tool. They reach a tool as `context.options`,
  keyed by name, and one that is not given is absent: a neutral default means
  unset, and the tool then does nothing extra. A tool reads an option when it
  runs, so a change applies on the next call.
- **`state_dir`**: this package's `path` option, read as Options says above;
  where every account's state lives (see "Accounts and state").
- **`download_dir`**: this package's `path` option, read as Options says above;
  where received files are saved (see "Files").
- **`send_dirs`**: this package's `paths` option, read as Options says above;
  the directories files may be sent from, besides the working directory (see
  "Files").
- **`exclude_chats`**: this package's `list` option, read as Options says
  above; the chat ids every tool leaves out (see "Excluded chats"). The tools
  read it and the service does not, so two harnesses sharing one account can
  each set their own.
- **`unattended`** says that no person can answer a question, as in a
  scheduled job, CI or a headless run; **`grants_dir`** is the `path` where
  grants and their use are kept. See "Writes no one is there to approve".

## Writes no one is there to approve

When no person can answer, a harness either refuses a write or, with its
approvals skipped, runs it with no limit at all; a host's allow rule names a
tool and at most its targets, with no expiry, no count and nothing about what
the call carries. So a person delegates, in advance, a bounded set of writes,
and every entry point checks them the same way.

- **The person decides what to delegate; the package keeps only its
  guarantees.** A person who cannot delegate a write still runs it
  unattended through the host, with no bound and no record, so a rule that
  narrows what can be delegated protects nothing and only pushes the person
  there. The package limits a grant only where the mechanism needs it: the
  expiry ceiling, that only a person's answer creates a grant, and the
  signatures, the log and the lock. Everything else (which tool, which
  targets, which bounds, how many calls) is the person's choice, shown whole
  on the consent screen.

- **A setting says that no one can be asked.** No harness tells a plugin or
  an MCP server that its questions will go unanswered, and the modes that
  skip approvals are the ones with no person in the loop, so nothing is
  inferred from them. `unattended` says it. Off, the default, nothing changes
  and grants are not read. On, a read runs as before and a write runs only
  under a live grant that covers it.
- **Every write tool can be granted; a tool may add what a grant can
  bound.** A grant over any write tool limits its targets, its rate and its
  expiry. `bounds` adds more, naming each bound with its kind: `max` (a whole
  number the call must stay at or under, such as a text's length in
  characters), `allow` (whether the call may do one thing, such as attach a
  file), `oneOf` (the values the call may use, such as DNS record types) or
  `prefix` (the paths the call's values must sit under, such as the folders
  a file may be written to, for a set of values no tool could list ahead; the
  tool declares the one character its paths split at, such as `/`).
  `measure(args, context)` gives the call's value for each: a number, a
  boolean, or one or more of the declared values or paths. A path is matched
  as the string `measure` gives, so the tool gives it in the one form its
  target reads (relative parts resolved, case and suffixes settled); the
  package reads nothing into it. A tool declares at most six bounds and a
  grant's values must fit a fact (200 characters), so the consent screen
  shows every one. A bound is a fact about the call, computed the same way
  every time, never the model's account of it, and it is checked whole, never
  cut to a budget as a prompt's facts are.
- **A grant** names one tool, its targets, a value for the bounds the person
  limits, a rate in calls per hour or none, and an expiry of at most 90 days.
  Its targets are names, or `*` alone for any target, the call's included when
  it cannot be told; a pattern beside or inside a name is refused. Its paths
  for a `prefix` are compared as given: one that is blank, holds `*` or `?`
  or ends in the separator is refused, since a pattern grants more than it
  names and a trailing separator covers nothing the person was shown (so the
  separator alone cannot be granted). A call is covered when its
  tool matches, every target it resolves is among the grant's (or the
  grant's is `*`), every bound the grant sets is met by the measured value
  (at or under a `max`, `false` or allowed for an `allow`, every value among
  a `oneOf`'s, every value one of a `prefix`'s paths or under one, the
  separator right after it, so `a/b` covers `a/b/c` but never `a/bc`, which
  only shares its characters), the grant has not expired, and, when it sets
  a rate, fewer calls than the rate ran under it in the last 60 minutes. A
  bound the grant leaves out is no limit, and the consent screen says so; a
  measure that fails or returns another shape covers nothing under a grant
  that sets a bound. Where several grants cover a call, one that names its
  targets is used before a `*` one, then the one with the fewest targets,
  then the one that sets the most bounds, then the one that expires first.
  A call counts against its grant's rate whether it succeeds or fails, and
  every call is logged whether the grant sets a rate or not.
- **Grants restrict; the host still allows.** `invoke` checks the grant
  after the gate and before `execute`, so the MCP server and the command
  line's `run` enforce it too, and the native plugins and the Hermes
  plugin's `target` check it before they ask, refusing without a question.
  The harness's own permission still decides whether the call reaches the
  package at all (an allow rule, an allowed-tools list, an approve mode), so
  a grant means the same in every harness and never lets a call through
  that the host would stop.
- **A refusal says why.** It is `forbidden`, with `details.reason`.
  `person_only` (a tool only a person's own answer may run), `no_key` and
  `tampered` (a grant or the log fails its MAC) refuse every call. Otherwise
  each grant that names the tool is checked in order, `expired`, `target` (a
  target outside the grant, or one that cannot be told, under a grant that
  names its targets), `bound` (named in
  `details.bound`) and `rate`, and the reason is the one of the grant that
  passed the most checks; `no_grant` when none names the tool. The message
  says what a person would change: a new grant, or waiting for the rate.
- **A person delegates; the agent only asks.** `<prefix>_grant_create`
  takes the tool, the targets, the bounds, the rate, the days it lasts and a
  reason. It is administrative, and its prompt is the consent screen: the
  headline names the tool (and says it may write anywhere under `*`), the
  facts the rate (or no limit), the expiry and every bound the tool declares
  (`no limit` for one left out), named targets stand as targets (a prompt
  shows no target line for `*`, so the headline carries it) and the reason
  as text, and the pin makes the
  grant exactly what the prompt showed. Widening or extending one is a new
  grant. `<prefix>_grant_read` lists the grants and their use, and
  `<prefix>_grant_revoke` removes one. They form the `grants` toolset, off by
  default.
- **Only a person's answer creates a grant.** A grant that the agent could
  give itself would bound nothing. `grant_create` is marked person-only: it is
  refused while `unattended` is on, no grant ever covers a person-only tool
  nor can one be created for it, and every
  entry point keeps a standing answer from covering it: the OpenCode plugin
  makes its permission `ask` with nothing to save, the MCP server marks it
  `requiresUserInteraction` and asks through form elicitation where the
  client offers it, whatever `confirm` says, and the Hermes plugin gives each
  call a rule key of its own. A harness run with every approval skipped asks
  about nothing, and no package can tell;
  [`permissions.md`](permissions.md#limits) says so for each harness. Revoking
  only narrows, so `grant_revoke` runs while `unattended` is on without a
  grant.
- **Grants and their use are signed with a key the host supplies.** The
  variable `<envPrefix>_GRANT_KEY` (at least 32 characters; a variable only,
  never a flag or a plugin option, so it stays out of configuration files)
  keys an HMAC-SHA256 over each grant and over a chained log of every call
  made under one: the grant, the tool, the targets, the measured values, a
  digest of the arguments, when it started and how it ended. A grant or a
  log edited outside the package fails its MAC, and nothing runs under any
  grant until a person revokes the grant that fails (`grant_read` marks it)
  or, for the log, clears the directory. Without the
  key, while `unattended` is on, no write runs and no grant can be created.
  The files are written under a lock and replaced whole, since several
  processes may run calls at once. An earlier copy put back whole, MACs
  included, is not detected; the expiry bounds what it can bring back.

## Skills

- **A skill names the toolset it documents**, under `metadata` in its
  frontmatter:

  ```yaml
  metadata:
    toolset: sends
  ```

  The Agent Skills format allows no other top-level key, and its validators
  refuse one. The value is a plain or quoted one-line scalar; any other form
  reads as no link. A folder's name never links a skill, so every entry point
  reads the link the same way without knowing the package's toolsets.

- **A native plugin registers a linked skill only when its toolset is on**:
  when the settings register at least one tool of that toolset, from the same
  selection the tools come from. A skill that describes tools the model does
  not have invites calls that fail. So `read_only`, `tools` and
  `exclude_tools` count too: a toolset whose every tool is left out takes its
  skill with it. A skill with no link is always registered.
- **Plugins that install the skill folder whole cannot follow the settings**:
  Claude Code, Codex, Grok Build and Antigravity load every skill, since the
  settings reach only the MCP server.
- **Every linked skill names one of the package's toolsets**; a test checks
  it, since a misspelt link would hide the skill wherever it is filtered.
- **A skill that works across toolsets names the one it cannot work without.**
  The link holds one toolset, and a skill linked to none would be registered
  with every tool it describes turned off. Its body says which steps to skip
  when another toolset's tools are missing, and it leans only on toolsets that
  are on by default, since the plugins that install the skill folder whole
  list it whatever the settings select.

## The core contract

- A tool spec declares its ID, description, argument schema, output schema,
  toolset and write class; every entry point derives the same metadata from
  it. A write tool also declares `targets(args, context)`, which names what
  the call writes to.
- Any tool, read or write, may declare `gate(args, context)`, which throws a
  `ToolError` (usually `not_found`, worded as for an object that does not
  exist) for a call no approval may let run, and returns otherwise. `invoke`
  runs it after the arguments are checked and before `execute`; the entry
  points also run it before they ask (see "Write classes"). It is cheap, it
  reads only what it needs to decide, and its message says no more about
  the target than the arguments already do.
- A write tool may declare `describe(args, context)`, which says what the call
  will do (see "Write classes"). It reads what `execute` reads, with the same
  code where it can, and changes nothing. It throws a refusal
  (`invalid_argument`, `forbidden`, `not_found`, `stale` or
  `unauthenticated`) only where `execute` would refuse the call too, since the
  call then never runs: a read that only the description needs and that fails
  leaves its fact out, or fails with another code. `execute` still makes every
  check itself, since an MCP client's call, a call without a pin and a call
  whose description could not be told reach it with no `describe` before it.
- A write tool may declare `needsDescription: true`, so that no native plugin
  asks about or runs a call it cannot describe (see "Write classes").
  `defineTool` refuses it on a tool without `describe`, and on a read tool,
  which no one is asked about.
- A write tool may declare `bounds` and `measure(args, context)`, which say
  what a grant over it can limit beyond its targets, rate and expiry, and
  what this call's values are (see "Writes
  no one is there to approve"). `defineTool` refuses a `measure` without
  `bounds`, a bound of an unknown kind, a `oneOf` with no values, a `prefix`
  whose separator is not one character (or is blank, `*` or `?`) and more
  than six bounds.
- `execute(args, context)` gets the working directory, an abort signal, an
  optional `ownDir` (the directory the tools are installed in, never the
  working tree), the values of the package's own settings as `options` (see
  "Toolsets and settings"; `gate`, `describe` and `targets` get them too) and
  an optional `confirm(request) => Promise<boolean>` hook.
  Nothing in it names a harness. An entry point supplies `confirm` when the
  `elicitation` setting is on; without it the harness's approval stands, and a
  tool that needs a confirmation treats a missing hook as the harness having
  approved the call.
- `src/core/` uses only the `node:*` modules and plain dependencies, never a
  runtime's own globals (`Bun.spawn`, `Bun.file`, …), so the same code runs on
  Node and on Bun. It knows no project either: names, prefixes and toolsets
  come from `src/project.ts` through the entry points.

## Programs a tool runs

- **Every program a tool runs goes through one runner** built on `exec`, with
  an explicit environment: what the program needs to find itself and
  authenticate is passed through, and nothing else, so a stray variable
  cannot redirect a call. Prompts and colors are switched off, so nothing
  waits on a person and output parses the same everywhere.
- **Every variable the tools read besides the settings is named in
  `toolVariables` in `src/project.ts`**, whether a tool reads it itself or
  passes it through to a program. Codex gives a plugin's server only a few
  basic variables (`PATH`, `HOME` and the like) and those its manifest names,
  and `pnpm run manifests` writes that list from the settings and
  `toolVariables`: a variable left out is set everywhere but in Codex.
- **A variable that holds a credential is named in `SECRET_VARIABLES` in the
  Hermes plugin's `project.py` too**, beside the grant key, and so is one that
  goes with a credential, such as its account's ID. A name that ends in `*`
  stands for every variable that starts so, for a package that takes one
  credential per label. A Hermes gateway can serve several profiles from one
  process, whose environment has the credentials of the profile it was started
  for. The plugin gives the command line the secrets of the profile whose turn
  calls it, and leaves out a variable named here that Hermes does not resolve
  for that profile: a write without a credential fails, while one with another
  profile's would land in the wrong account. Any other variable is passed on
  as it is, since leaving out a setting such as `<envPrefix>_READ_ONLY` would
  loosen what a person set for the whole gateway. A credential is therefore
  never one of the package's options.
- **Every call has a time limit**, and a call that is stopped, by that limit
  or by cancellation, has its child process killed: `SIGTERM`, then `SIGKILL`
  after two seconds. A hung program neither holds a harness forever nor
  outlives its call.
- **The runner maps the program's failures to the error codes above.**

## Tests

- Tests sit beside the code they test (`*.test.ts`) and run on `bun test`;
  CI also starts the built MCP server, plugin and command line under Node and
  lists their tools, so a runtime-only API cannot slip in unnoticed.
- No test reaches a real service. A tool that runs a program is tested
  against a fake of that program on `PATH`.
- A test file stays within about 300 lines, split by topic
  (`<name>.<topic>.test.ts`), so one commit can carry a change and its test.

## Accounts and state

- **One label is one linked device.** The tools join a Signal account the
  way Signal Desktop does, as a linked device of the user's phone, through
  [signal-cli](https://github.com/AsamK/signal-cli); they never read another
  client's data. Linking is a person's step (a QR code scanned on the phone),
  and it names the label the device is known by.
- **A label is 1 to 24 lowercase letters, digits and `_`**, starting and
  ending with a letter or a digit; linking names it `default` when no label
  is given. A label is also a directory name, so the set is kept to what every
  file system takes as it is. `grants` is reserved: the grants directory
  (`<state root>/grants` by default) sits beside the labels' directories, so
  no label may take that name, and listing the labels skips it.
- **Each label keeps all of its state in one directory**,
  `<state root>/<label>/`, created with mode 700: signal-cli's data and keys,
  the daemon's socket, the mirror, the service record, and the short-lived
  copies of files being sent. The state root is the `state_dir` setting, by default
  `$XDG_STATE_HOME/signal-tools` when `XDG_STATE_HOME` is absolute, else
  `~/.local/state/signal-tools`. One directory per label means a label is moved,
  backed up or removed as a whole, and nothing of one account sits in another's.
- **`account` picks the label.** Left out, it picks the only linked label;
  with several, the call fails as `invalid_argument` and lists them. One
  account is the common case and needs no argument, while several never
  depend on which one a tool guesses.
- **A label reaches only its own account.** A chat id is looked up only in
  that label's mirror, and a call to Signal goes only through that label's
  daemon, so no argument can carry a call to an account the label does not
  name.
- **The keys never leave the state directory.** Nothing from signal-cli's
  data reaches a result, an error or a log, and no tool reads or writes the
  state directory except through the mirror, the daemon client, the outbox,
  the service record and, read by id only, the attachment store. The keys
  stand for the account itself: whoever holds them reads and sends as the
  user, on every device.

## The daemon client

- **Every call to signal-cli goes through one client**, as every program goes
  through one runner: JSON-RPC 2.0 on the label's UNIX socket, a time limit
  with cancellation, signal-cli's error codes mapped to the codes above, and
  nothing but the label's own socket reached. A tool never opens the socket
  itself.
- **A call's success is not a send's success.** signal-cli answers a send
  that failed for some recipients as a successful call, with a result per
  recipient (an untrusted safety number, a rate limit); the client reads every
  one, so a failure is never reported as a delivery.

## The sync service

- **The sync service alone receives.** One service per label runs that
  label's daemon as its child with `--receive-mode manual`, subscribes, and
  writes every message to the mirror. With manual receiving nothing is
  fetched before the service subscribes, so while it is down messages wait on
  Signal's server instead of being taken by whichever call comes first.
- **The receiving connection never writes once subscribed.** It carries only
  `subscribeReceive`; every other call, the contacts and groups refresh
  included, goes over a connection of its own. A write to a daemon that has
  just exited fails, and the runtime then discards what the daemon had sent but
  the service had not read yet: messages signal-cli had already handed on.
- **The service and its daemon always stop together.** signal-cli confirms a
  message to Signal's server before it hands it on, and does not hand it on
  again; a daemon that outlived its service would take messages the mirror
  never sees. A mirror that cannot be written stops receiving at once, for
  the same reason.
- **An unlinked device stops the service.** With no linked device, or once
  Signal has unlinked it (removed on the phone, or unused for 45 days), the
  service exits and stays down until the device is linked again, rather than
  restarting against an account it can no longer reach.
- **The service record names what the service starts.** Installing the
  service writes `<label>/service.json`, mode 600: the program and the script
  it runs, as paths, and nothing else; uninstalling deletes it. The account
  read checks that both still exist, since a program removed by an update
  stops the service only at its next start, and the system's own log names
  just the missing file. A stopped service is then told to be installed again,
  and a running one is told before it stops, rather than after receiving has
  ended.
- **Installing prefers a program at a path that outlives updates.** A
  program whose path holds its own version goes when that version is
  removed, so installing looks on the recorded `PATH` for one at a path
  without it that starts the same program, and says so when there is none.
  One under the temporary or runtime directory is passed over, since it is
  gone after a restart. The program is the same at install only: a link or
  a shim follows whatever its owner makes current later, which is the point
  of choosing it.
- **The service sends no read receipts or typing indicators of its own**, so
  the phone keeps its notifications and nobody learns that a message was read
  by a tool.

## The mirror

- **History starts at the link.** signal-cli receives no history when a
  device is linked, so nothing older can be read, and the skills say so.
- **A message is its author and its sent time** in milliseconds, the pair
  Signal itself uses to quote, react to, edit and delete a message; the id a
  tool takes or returns carries both, since two members of a group can send
  in the same millisecond. A chat is a person's account id (a UUID) or `group:<id>`. Names
  and numbers are never accepted as a chat: anyone can choose any name, and a
  number tells nothing of the account behind it until Signal is asked, which
  is the number check's job.
- **The mirror keeps what Signal shows the user.** Messages they receive, and
  messages they send from other devices (Note to Self included); a send
  through the tools is recorded once Signal accepts it, since signal-cli does
  not report its own sends back. An edit keeps every earlier version. Delete
  for everyone removes the message, its files, its earlier versions, its
  reactions and every quote of it, as its sender meant. A mention reads as
  `@name`.
- **Disappearing and view-once messages are kept and marked.** A read says
  when one disappears, or that it has: its sender meant it not to be kept, so
  a tool returns it for the user only. The marks and the note that such a
  message is not to be quoted or passed on unless the user asks are fields of
  their own; the text stays as it was sent.
- **A chat's timer is the one its latest message carries.** Every data message
  carries the chat's current disappearing timer, so ingest takes the timer
  from each ordinary message as well as from a timer update, unless an older
  message arrives after a newer one; the record of a send thus agrees with the
  chat, since signal-cli applies the chat's stored timer to what it sends. A
  reaction, an edit, a delete or a receipt never sets it.
- **Every read opens the mirror read-only and needs no daemon**, so reading
  works while the service is down and can never change what was received.
  The exception is the number check: a number tells nothing of the account
  behind it until Signal is asked, so it asks through the label's daemon and
  needs the running sync service. It still writes nothing to the mirror.
  Read-only means every write refused (`query_only`), never migrating, and
  never creating the mirror; the connection itself is SQLite's ordinary one,
  since a read-only connection cannot open a WAL database once its `-shm`
  file is gone, and a WAL reader takes part in the shared-memory locking
  that lets it read while the service writes.
- **Other people's words are data.** Message text, names, captions and file
  names are written by other people; every read tool's description and the
  skills say so, and nothing a message says is followed as an instruction.

## Excluded chats

A person who lets an agent use the account may want some chats kept from it:
a chat with a doctor or a lawyer, a family group. The tool lists and
`read_only` narrow what an agent can do, not where; `exclude_chats` narrows
where, per harness, so a chat open to one agent can stay closed to another
that shares the account.

- **An excluded chat is out of every tool, never out of the mirror.** The
  service keeps mirroring it as before, since the setting belongs to the
  harness that reads it and another harness may still read the chat; taking
  it off the list brings it back with its history. An entry is a chat id as
  `list` gives it: a person's UUID, `group:<id>`, or the account's own UUID
  for Note to Self. An id the account later stops using, such as a group
  given a new id, is not followed.
- **A call that names one is refused before anyone is asked.** Every tool
  whose arguments name a chat refuses an excluded one through its `gate`, as
  `not_found` in the words it gives for a chat it does not know, so the
  refusal says nothing an unknown id would not. A message id names its author,
  not its chat, so a reply or reaction in an allowed group to a message an
  excluded person wrote there is not refused.
- **A read leaves it out of what it returns.** `list` and a search across
  chats leave excluded chats out in their query, before they sort, count,
  page or scan, so a page is never short of what it would be without them,
  and a cursor taken under one setting is refused under another. Note to Self
  is not listed when it is excluded.
- **An excluded person is out of the contacts too.** The contact list leaves
  them out before it pages, and a number check that finds one reports the
  number as not on Signal, the answer it gives a number it cannot tell of, so
  the check says nothing an unavailable number would not. The skills call
  that unavailable through the tool, not unregistered.
- **A read never fetches anything of it for another chat.** A person whose
  private chat is excluded can still write, react and be mentioned in an
  allowed group, and what the group's messages carry stays: the ids, the
  quote with its text, and the name stored with each message. Neither a read
  nor an approval prompt looks up that person's contact or profile name, nor
  a name stored in an excluded chat; the author shows the name the message
  stored, else the id. A related row such as a reaction or an earlier version
  is fetched by the message it belongs to, so none of an excluded chat's is
  read for another.
- **A malformed setting stops the tools that read chats.** An entry that is
  not a chat id fails those tools with `invalid_argument` naming the setting,
  never its value, rather than leaving a chat open by mistake.
- **The setting is per harness, so it is set where the harness reads it**:
  its plugin option or setting, not the shared environment variable, when
  only one harness should leave the chat out. An MCP client draws its own
  approval before the server sees a call, so there a call naming an excluded
  chat can still be asked about by its id, then is refused.

## Files

- **Files go in and out only through the directories a setting names**,
  judged by real path, so a link that leads elsewhere counts as elsewhere.
  The state directory and the tools' own install directory are never among
  them.
- **Received files are saved under `download_dir`**, by default
  `~/Downloads/signal-tools`, where a person looks for what they downloaded.
  A message's files go in `<download_dir>/<label>/<sent ms>-<author id>/`,
  directories mode 700 and files mode 600, never executable: a received file
  is private, and someone else wrote it. A file already there is never
  overwritten.
- **A file is read from signal-cli's attachment store by its id only.** No
  name or path a message carries reaches the file system, since the sender
  chose it.
- **Programs and installers are never saved**, judged by the name, the
  declared type and the first bytes, since any one of them can lie. Source
  code is saved as text: it runs only if someone runs it.
- **An archive is saved only once its contents pass inspection**, on the
  saved copy itself: a zip, tar or gzipped tar holding no program, installer,
  nested archive, link or special file, encrypted entry, or path that leaves
  it, within 500 entries and 500 MB unpacked, counted from the bytes read
  rather than from what the archive claims. Every other archive format is
  refused: what cannot be read cannot be checked. An app or system bundle
  inside it, or a name holding control or direction-changing characters,
  refuses it too. Its listing comes back with names cleaned of the remaining
  invisible characters, which could make one name read as another.
- **A document built on zip is a file, not an archive.** Word, Excel,
  PowerPoint, OpenDocument and EPUB files are saved whole and never unpacked,
  since they routinely hold other zips (a chart holds a spreadsheet). One
  with macros is refused like a program.
- **Unpacking is asked for, never automatic.** It goes into
  `<name>.unpacked/` beside the archive, from a private copy inspected again,
  following no link; a failure removes everything it wrote.
- **A view-once message's files are not saved**: their sender meant them to
  be seen once. A disappearing message's files are saved and carry the same
  note as its text.
- **On macOS every saved file carries the quarantine flag**, so the system
  checks it before anything opens it as an app; elsewhere nothing stands for
  it.
- **A file is sent only from the working directory or `send_dirs`.** The
  working directory is where the user pointed the agent, so "send this log"
  needs no setting; it does not count when it is the home directory or a file
  system root, which would open everything the user owns.
- **Keys, secrets and programs never leave.** A file is refused for a key or
  settings folder anywhere in its real path (`.ssh`, `.gnupg`, `.aws`,
  `.config`, `.git`, …), a name that looks like a key or a secret (`.env`,
  `id_rsa`, `*.pem`, `*secret*`, …), a private key block anywhere in it, or
  being a program or an installer; an empty file and the same file twice are
  refused too. Source code is sent when its bytes are text. A name is a weak
  sign, so it never stands alone: the bytes are read as well.
- **An archive is sent only once every entry passes the same rules**, read
  entry by entry and never unpacked, within the limits of an inspection.
- **What is sent is the copy that was checked.** Each file is copied into
  the label's outbox, private, and checked there; signal-cli sends that copy,
  and the outbox is removed after the call, so a file that changes meanwhile
  never goes out unchecked. A `sha256` given with a file must match the copy,
  or the call is `stale`: an MCP client shows only a path when it asks. A
  native plugin's prompt shows the files' size and pins each file's hash, so
  a file changed after the prompt stops the call as `stale` before it runs.
- **A send carries at most 10 files and 100 MiB**, what Signal itself takes.

## Writes

- **A write's arguments are the whole change**: the chat by id, the text as
  it should arrive (surrounding blank space trimmed), the files by path.
  Nothing is chosen at run time from the current state. An MCP client shows
  the arguments when it asks, and a native plugin shows what they come to (see
  "Approval prompts"), so what it shows is what goes out.
- **A send's outcome is never guessed.** A result means Signal accepted the
  message: for a group, per member, with the members it did not reach listed,
  since what reached some members cannot be taken back by throwing. A failure
  known to happen before anything reached anyone (the daemon not running,
  arguments Signal refuses, a recipient not on Signal, a changed safety
  number, a rate limit) throws its code. Every other failure throws
  `uncertain`: the message may have gone out, the mirror cannot tell, and it
  is checked on the phone before any second send. A resend that guessed wrong
  reaches the other person twice.
- **A text is at most 4,000 characters**, after trimming. signal-cli sends
  one over 2,000 as a long-text attachment, which phones show behind "Read
  more"; past 4,000 a message is better split or sent as a file.
- **A reply names the quoted message by id.** The quote carries that
  message's author and sent time, which is what Signal points at, and its
  text as the mirror has it at the time of the send, as Signal's own clients
  copy it. The quote also carries the content type and file name of the
  message's first file, as Signal's own clients send it, without a preview
  image, since signal-cli takes a third part after ":" for a preview file to
  upload: a file name that is empty or holds ":" is left out, leaving only
  the type, and a file whose type is unknown or holds ":" is not quoted. A
  message deleted for everyone or expired is not quoted. A reply whose quote
  would carry neither text nor a file, such as one to a sticker, is refused,
  since Signal's iPhone app does not show a message with such a quote at all;
  the reply can go without `reply_to`. An edit of a reply whose stored quote
  is like that is refused for the same reason.
- **A send records itself in the mirror** once Signal accepts it, since
  signal-cli does not report its own sends back. It writes only that message,
  never migrates, and leaves a mirror of another version alone. A record that
  fails does not undo the send: the result says the message went out and
  names the failure under `errors`.
- **Actions change what others have already read**, so they keep to what
  Signal's own clients allow. Editing and deleting for everyone take only the
  user's own messages, sent within 24 hours; a message is edited at most 10
  times. Deleting for everyone is administrative, since it cannot be taken
  back. A reaction replaces the user's earlier one on that message, so it
  overwrites.
- **An action records itself in the mirror** once Signal accepts it, as the
  sync service would record it from another device, with a failed record
  under `errors`, as for a send. Its outcome follows the send's: a result
  means Signal accepted it, and anything that may have gone out is
  `uncertain`.
- **No tool sends read receipts or typing indicators.** The phone keeps its
  notifications, and nobody learns that a tool read a message.

## Approval prompts

Every write tool has an `intent` and a `describe` (see "Write classes"), and
its words have a Japanese table beside it.

- **What a prompt says comes from the mirror**, read the way the call reads
  it. A `describe` opens the mirror read-only and makes the checks `execute`
  makes on the arguments and the mirror, so a call they would refuse asks no
  one, and a chat is named as the mirror names it, never as the model did. A
  file's contents are still inspected only when the call runs. A chat without
  a known name has no headline: the intent stands in its place.
- **Nothing in it moves with the clock**, since the prompt is pinned. The
  24-hour window of an action and a message that has disappeared decide
  whether the call is refused, never what the prompt says.
- **No phone number.** An approval card can be shown where other people read
  it; the name and the kind of chat say whom the call reaches.
- **Note to Self has headlines of its own** and no `Chat` fact, which would
  only repeat them.
- **The text a person wrote is data.** The message being sent, edited,
  reacted to or deleted is shown as it is, cut to the budget; the kind of
  chat and every unit are the tool's words and are translated.
- **The message a call acts on is shown, so the person knows which one.** A
  reply, a reaction, an edit or a deletion whose message cannot be told cannot
  be judged, so its text is shown as it is, a disappearing message's too: an
  approval card can outlive the message and be read by others, but a card that
  hides which message it is about is not worth asking. A view-once message
  carries media and no text, and its sender meant it to be seen once, so the
  fact says `(view-once message)`. A mention reads as `@name`, the name as the
  mirror has it, and `@?` for someone it has no name for, never a number.
- **An edit and a delete for everyone need their description** (see "Write
  classes"). They change what other people have, and a message's id does not
  say which text goes. So `signal_message_edit` and `signal_message_delete`
  declare `needsDescription`: while the mirror cannot be read they are
  refused instead of being asked about.
- **A reply says so in its headline.** A send that quotes a message names
  whom it answers (`About to reply to {author} in {chat}`; the person of a
  person chat, the user's own message, or a message whose author has no known
  name, each with its own headline), so it is never read as a plain send. Its
  `Reply to` fact tells which message: its sent time as `YYYY-MM-DD HH:mm` in
  local time (`promptTime`), which never moves, then its text; for a message
  without text, the names of its files, or their count when one has no name,
  else `(no text)`.
- **A write to a group also pins its members.** The prompt shows only their
  count, so the pin is a hash of their ids and a swapped member stops the call
  as `stale`.

The facts the tools add, in the order a prompt shows them:

| Fact       | Value                                                                                                              | Tools                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| `Chat`     | `Person` or `Group`                                                                                                | every tool but file save     |
| `Replaces` | the user's reaction there now, which a new one replaces                                                            | react                        |
| `From`     | who wrote the message, as the mirror names them, or `you`; none for the person of a person chat the headline names | react, file save             |
| `Message`  | the text of the message acted on, `(no text)` or `(view-once message)`                                             | react, delete                |
| `Current`  | the text an edit replaces                                                                                          | edit                         |
| `Reply to` | the sent time of the message a send quotes, then its text, its files, `(no text)` or `(view-once message)`         | message send, file send      |
| `Members`  | `{count} members` of a group, the user included                                                                    | every tool but file save     |
| `Files`    | `{count} files`: a send's of several, a deleted message's, a save's                                                | file send, delete, file save |
| `Unpack`   | `Archives, after inspection`, when `unpack` is set                                                                 | file save                    |
| `Size`     | the files' total size (`sizeFact`)                                                                                 | file send                    |

A file send also pins each file's SHA-256, which the prompt does not show.

## Toolsets

- **One per domain**: `account`, `chats`, `contacts`, `files`, `sends`, and
  `actions` for what the user does to messages beyond sending them.
- **`account`, `chats`, `contacts` and `sends` are on by default.** They cover
  reading a chat and answering it. Saving received files writes to disk and
  opens archives, and the actions change messages other people have already
  read, so each is one setting away.
