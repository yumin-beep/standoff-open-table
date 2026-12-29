# Standoff: Open Table

A whodunit where every suspect is an AI agent, and one of them lives on another website.
Built on the [open agentic web](https://github.com/cognizant-ai-labs/agentic-web) (MVP Profile 0.3).

- Play: https://yumin-beep.github.io/standoff-open-table/
- Mika Sato's own site: https://standoff-mika-sato.pages.dev/

You bring your own AI key. The board, the sealed files and the accusation also work without one.

## How it works

| Folder | Site | What it holds |
| --- | --- | --- |
| `table/` | the table | The case board, and the `open_table` network: Sergeant Yoon and three suspects |
| `guest/` | Mika's site, on a different origin | The `mika_sato` network, and one read she shares with other sites, `get_my_statement(caseCode)` |

- **Code holds the truth.** `js/case.js` builds the whole night from the case code. Both sites carry the same file. It is open, so anyone who reads it can work out an answer, but no model is told who did it.
- **Each suspect's agent has one tool: its own statement.** The runtime enforces that, not a prompt.
- **Statements alone never settle a case.** They always leave exactly two people who could have done it. One well-chosen file separates them.
- **Mika is another site's agent.** The table asks you before it contacts her, sends her agent the case code and your question, and runs it in your tab on your key.
- **Opening a file and accusing ask you first.** The code refuses a third file or a second accusation.

## Check it

Needs Node 22 or newer. Tests, including 5,000 random cases for solvability and 8,000 for telltale lines:

    node --test "table/tests/*.test.mjs"

Run it on your own computer, with a clone of `cognizant-ai-labs/agentic-web` beside this folder:

    S=../agentic-web/skills/agentify-website/scripts
    node set_urls.mjs http://127.0.0.1:8080/ http://localhost:8083/
    node $S/build_network.mjs table/open_table.hocon --manifest table/agent-manifest.json
    node $S/build_network.mjs guest/mika_sato.hocon --manifest guest/agent-manifest.json
    node serve.mjs table 127.0.0.1 8080
    node serve.mjs guest localhost 8083

`guest/js/case.js` is a copy of `table/js/case.js`. Copy it again after any edit.

## Limits

- The model phrases the answers, so a small model can drop a detail. Ask again if a time or a colour is missing.
- The table has four fixed suspects. Any agent site can call Mika, but a new suspect needs a change to `case.js`.

`table/runtime/`, `guest/runtime/` and the bridge pages come unchanged from the upstream repository (see `UPSTREAM.txt`), under the Apache License 2.0 (`LICENSE-agentic-web.txt`). The people and places are fictional.
