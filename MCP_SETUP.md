# Connect Claude to NextShift

## Hosted connection

1. Replace `YOUR-SERVICE` with the public Render service hostname.
2. In Claude, open **Settings → Connectors → Add custom connector**.
3. Enter the MCP server URL: `https://YOUR-SERVICE.onrender.com/mcp`.
4. Approve the three NextShift tools when Claude asks.
5. Open the public NextShift board in another tab. Ask Claude:

   > Add a handover for the morning team: the oat milk delivery is short by two cartons. Put it under Kitchen, assign it to the morning lead, mark it high urgency, and ask them to call the supplier by 10 am.

6. Refresh the board if needed. Open the new card, change its owner or status, and save. The change is stored by NextShift and visible from the board.

## Local development

Run `npm start`, then configure a local MCP-capable Claude client to connect to `http://localhost:3000/mcp`. Some Claude clients only permit remote HTTPS connectors; for those, deploy the service first.

## Tool behavior

`create_handover` writes one record and returns its ID. `list_handovers` reads the same records shown by the app. `update_handover` changes the record identified by that ID. The board can also create and edit records directly.

The MCP endpoint currently has no authentication. Use sample data only. Add OAuth or another access-control layer before a real customer launch.
