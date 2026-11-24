# Website

A static draft of the React Nitro landing page. It is one HTML file with no build step.

```sh
bunx serve website
```

Open the printed address. The page reads the pixels of the photos in `art/` from a canvas, which browsers block for files opened straight from disk, so the dithered backgrounds stay empty without a server.

The layout follows the ruled column of the performance-saas site: photos printed as dithered dots in the logo's brown, orange and cream, and the logo's slanted grid behind the hero.

## Hero image ideas

`#hero-images` shows each candidate photo in the real hero. The landing page uses 04b, the rocket launch. Delete that page, its markup in `index.html` and the unused photos once the hero is settled.

## Fonts

Switzer loads from Fontshare and IBM Plex Mono from Google Fonts. Switzer's license does not allow committing its font files to a repository, so keep it on the Fontshare API or self-host it only on the deployed site.
