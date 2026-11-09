export const demoReply = `# A little more than plain text

This reply arrives a few characters at a time. **Bold text**, *emphasis*, and \
\`inline code\` stay formatted while the message grows.

## A small plan

1. Receive a new piece of the reply.
2. Wait until its Markdown block is complete.
3. Let the native renderer draw the message.

> The original message stays intact. Finished blocks keep their layout as a soft gradient reveals their text.

### Code, as it arrives

\`\`\`typescript
const message = {
  role: 'assistant',
  content: 'Hello from React Nitro!',
}
\`\`\`

### A table

| Feature | Rendering |
| --- | --- |
| Headings and lists | Native |
| Code and tables | Native |
| Text selection | Available when finished |

Visit [Software Mansion](https://swmansion.com) for the renderer behind this demo.

Unicode travels with the reply too: café, 日本語, and 👋.

**All done.** Try restarting mid-stream, showing the complete reply, or selecting this text.
`
