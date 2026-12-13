# NextShift

**The handover board that gives the next shift a better start.**

NextShift is a small operations app for independent hotels, hostels, cafes, and other shift-based teams. Claude turns a natural-language request into a structured handover through MCP. The app stores it, keeps it live, and gives the team a straightforward board to review and edit.

## Product boundaries

- No model calls, AI SDKs, or AI provider keys in the app.
- Claude does the interpretation and writing through the customer's own Claude account.
- NextShift provides durable storage, shared access, editing, status, ownership, and a live board.
- Current MVP storage is a JSON file. Mount persistent storage in production.

## Run locally

Requires Node.js 20 or later. No runtime package dependencies.

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). On first start, a few clearly fictional sample handovers are created so the board is easy to explore. Delete or replace them before showing the product as a customer workspace.

## Deploy

The included `render.yaml` describes a small Node web service with a persistent disk mounted at `/var/data`. Connect this folder's Git repository to Render and deploy the blueprint. When the service is live, verify `/api/health`, open the service root, and set the MCP URL to `https://YOUR-SERVICE.onrender.com/mcp`.

This is a demo MVP: the shared board has no user accounts or role-based access yet. Don't put real guest personal data in the public demo. Add authentication, authorization, backups, and a database before onboarding paying teams.

## MCP tools

- `create_handover`: create a concise handover from a confirmed instruction.
- `list_handovers`: read the shared board, optionally filtered by status, area, or owner.
- `update_handover`: update a status or assignment using an existing handover ID.

See [MCP_SETUP.md](MCP_SETUP.md) for Claude connection steps and example prompts. See [PITCH.md](PITCH.md) for the time-coded founder video script.
