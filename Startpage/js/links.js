// Edit this list to change what's on the page.
const LINK_GROUPS = [
  {
    name: "Media",
    links: [
      { name: "YouTube", url: "https://www.youtube.com" },
      { name: "Twitch", url: "https://www.twitch.tv" },
      { name: "Spotify", url: "https://open.spotify.com" },
      { name: "Crunchyroll", url: "https://www.crunchyroll.com" },
    ],
  },
  {
    name: "Social",
    links: [
      { name: "Facebook", url: "https://www.facebook.com" },
      { name: "Reddit", url: "https://www.reddit.com" },
      { name: "Twitter", url: "https://x.com" },
      { name: "Instagram", url: "https://www.instagram.com" },
      { name: "GitHub", url: "https://github.com" },
    ],
  },
];

function renderLink({ name, url }) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = url;
  link.textContent = name;
  item.append(link);
  return item;
}

function renderGroup({ name, links }) {
  const list = document.createElement("ul");
  list.setAttribute("aria-label", name);
  list.append(...links.map(renderLink));
  return list;
}

document.getElementById("links").append(...LINK_GROUPS.map(renderGroup));
