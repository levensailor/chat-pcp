# chat pcp

A quiet globe for writing a song before an instrument is involved. Place a line, a feeling, a clip, or a song idea on the sphere. Drag ideas along the surface, resize them, and pull a line from one edge to another. The line stays only when it snaps.

There is no clock, no map, and no account. Ideas stay in this browser.

## Author

Jeff Levensailor

## Use

Open the globe. The cursor is a finger. Drag empty space to turn it. Click to place an idea. Click a disc and choose an image. It is resized and rounded to fit that disc. Drag a disc to move it. Scroll or pinch to resize. Hover the rim, then drag a line to another idea until it locks. Release anywhere else and the line disappears. Backspace deletes the selected idea.

## Deploy

The app is Next.js on Vercel. Push `main` and Vercel builds it. There is no server and no environment variables.

```bash
vercel --prod --yes
```

## Live

https://chat-pcp.vercel.app

## Login

There is no login. Nothing is sent to a server. The board is stored in this browser.
