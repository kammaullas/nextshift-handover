# Publish the live demo

This folder is ready to deploy as a Node web service. Render is configured in `render.yaml`; the service uses a persistent disk for handover data.

1. Put this folder in a Git repository you control and push it to GitHub.
2. In Render, choose **New → Blueprint** and connect that repository.
3. Review the service and disk configuration from `render.yaml`, then deploy.
4. After deployment, open `https://YOUR-SERVICE.onrender.com/api/health`. It should return `{"ok":true,"service":"NextShift","aiCalls":0}`.
5. Open the service root and confirm the board renders. Its MCP URL is `https://YOUR-SERVICE.onrender.com/mcp`.
6. Add that URL to Claude as a custom connector and follow [MCP_SETUP.md](MCP_SETUP.md).
7. Put the verified app URL and MCP URL into the assignment submission form. Record the demo against the public service, not localhost.

Render needs an account connected to the repository. Hosting and disk billing are controlled by the account owner. Do not submit the app until the public URL works and you have confirmed the board is safe to show.
