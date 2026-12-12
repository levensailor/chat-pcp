import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import { BOARD_KEY, DB_NAME } from "@/lib/copy"
import type { Board } from "@/lib/types"

interface ChatPcpDb extends DBSchema {
  board: { key: string; value: Board }
  blobs: { key: string; value: Blob }
}

const emptyBoard: Board = { entities: [], edges: [] }

let database: Promise<IDBPDatabase<ChatPcpDb>> | null = null

function db(): Promise<IDBPDatabase<ChatPcpDb>> {
  if (!database) {
    database = openDB<ChatPcpDb>(DB_NAME, 1, {
      upgrade(next) {
        next.createObjectStore("board")
        next.createObjectStore("blobs")
      },
    })
  }
  return database
}

export async function loadBoard(): Promise<Board> {
  try {
    const stored = await (await db()).get("board", BOARD_KEY)
    if (!stored) return emptyBoard
    return {
      entities: Array.isArray(stored.entities) ? stored.entities : [],
      edges: Array.isArray(stored.edges) ? stored.edges : [],
    }
  } catch {
    return emptyBoard
  }
}

export async function saveBoard(board: Board): Promise<void> {
  try {
    await (await db()).put("board", board, BOARD_KEY)
  } catch {
    /* the globe still works in memory if storage is blocked */
  }
}

export async function putBlob(id: string, blob: Blob): Promise<void> {
  await (await db()).put("blobs", blob, id)
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  try {
    return await (await db()).get("blobs", id)
  } catch {
    return undefined
  }
}

export async function deleteBlob(id: string): Promise<void> {
  try {
    await (await db()).delete("blobs", id)
  } catch {
    /* ignore a failed cleanup */
  }
}
