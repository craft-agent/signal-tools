"""The plugin's identity and constants that differ between tool packages."""

from __future__ import annotations

#: The plugin's name: used as a log prefix, approval rule key prefix and Hermes toolset prefix.
PLUGIN_NAME = "signal-tools"

#: The built command-line name used in error and log messages.
CLI_NAME = "signal-tools-cli"

#: The prefix skills start with: skills named ``<SKILL_PREFIX><topic>`` are registered without it.
SKILL_PREFIX = "signal-"

#: The environment variables that hold a secret: the grant key, the tools' credentials and what goes with a credential,
#: such as its account's ID. A name that ends in ``*`` stands for every variable that starts so. Where one gateway
#: serves several profiles, a tool gets the calling profile's value of each or none. Write SECRET_VARIABLES on one
#: line with double quotes.
SECRET_VARIABLES: list[str] = ["SIGNAL_TOOLS_GRANT_KEY"]

#: The emoji each toolset is shown with.
TOOLSET_EMOJI: dict[str, str] = {
    "account": "🪪",
    "chats": "💬",
    "contacts": "📇",
    "files": "📎",
    "sends": "📤",
    "actions": "🔧",
}

#: The settings the tools themselves read: each snake_case name and a type (``text``, ``boolean``, ``number``,
#: ``list``, ``path`` or ``paths``) or a dict with ``type`` and optional bounds (``integer``, ``min``, ``max``),
#: as in ``src/project.ts``. Write OPTIONS on one line with double quotes. A setting ``a_b`` becomes ``--a-b``.
OPTIONS: dict[str, str | dict[str, object]] = {"state_dir": "path", "download_dir": "path", "send_dirs": "paths", "exclude_chats": "list"}

__all__ = [
    "CLI_NAME",
    "OPTIONS",
    "PLUGIN_NAME",
    "SECRET_VARIABLES",
    "SKILL_PREFIX",
    "TOOLSET_EMOJI",
]
