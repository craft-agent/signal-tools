import { afterAll, beforeAll, describe, expect, setSystemTime, test } from "bun:test"
import { rmSync, writeFileSync } from "node:fs"
import type { ToolContext, ToolSpec } from "../core"
import { AT, createActionFixture, OWN, type ActionFixture } from "../core/message/action.testing"
import { signalMessageDelete } from "../core/message/delete"
import { signalMessageEdit } from "../core/message/edit"
import { accepted } from "../core/message/send.testing"
import { messageId } from "../core/signal/ids"
import { ALICE, ME } from "../core/signal/mirror.testing"
import { ALL_TOOLS } from "../tools"
import { approvalOf } from "./pin"

describe("a tool whose arguments do not say what is lost", () => {
  const ARGS = { chat: ALICE, id: messageId(ME, OWN) }

  /** One call of each tool that needs its description, on the user's own message. */
  const CALLS: [string, ToolSpec, object][] = [
    ["a deleted message", signalMessageDelete, ARGS],
    ["an edited message", signalMessageEdit, { ...ARGS, text: "see you at 7" }],
  ]

  let healthy: ActionFixture
  let broken: ActionFixture

  const contextOf = ({ stateDir }: ActionFixture): ToolContext => ({ cwd: stateDir, stateDir })

  async function labelWithOwnMessage(): Promise<ActionFixture> {
    const label = createActionFixture()
    label.ownMessage(OWN, { message: "see you at 6" })
    await label.serve(accepted(ALICE))
    return label
  }

  beforeAll(async () => {
    setSystemTime(new Date(AT))
    healthy = await labelWithOwnMessage()
    broken = await labelWithOwnMessage()
    broken.closeMirror()
    for (const suffix of ["-wal", "-shm"]) rmSync(broken.paths.mirror + suffix, { force: true })
    writeFileSync(broken.paths.mirror, "no database ".repeat(100))
  })

  afterAll(async () => {
    setSystemTime()
    await healthy.close()
    await broken.close()
  })

  test("is one of these", () => {
    const needing = ALL_TOOLS.filter((spec) => spec.needsDescription).map(({ id }) => id)
    expect(CALLS.map(([, { id }]) => id).sort()).toEqual(needing.sort())
  })

  test.each(CALLS)("is described and pinned over a healthy mirror: %s", async (_what, spec, args) => {
    const approval = await approvalOf(spec, args, contextOf(healthy))
    expect(approval.refused).toBeUndefined()
    expect(approval.description).toBeDefined()
    expect(approval.pin).toBeString()
  })

  test.each(CALLS)("is refused while the mirror cannot be read, and no one is asked: %s", async (_what, spec, args) => {
    const approval = await approvalOf(spec, args, contextOf(broken))
    expect(approval.refused?.code).toBe("internal_error")
    expect(approval.refused?.cause).toMatchObject({ message: "file is not a database" })
    expect(approval.resources).toBeUndefined()
    expect(broken.daemon().calls).toEqual([])
  })
})
