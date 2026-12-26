// Edit this list to change what's on the page. Icons live in Assets/.
const LINK_GROUPS = [
  {
    name: "Media",
    links: [
      { name: "YouTube", url: "https://www.youtube.com", icon: "youtube.png" },
      { name: "Twitch", url: "https://www.twitch.tv", icon: "Twitch.png" },
      { name: "Spotify", url: "https://open.spotify.com", icon: "Spotify.png" },
      { name: "Crunchyroll", url: "https://www.crunchyroll.com", icon: "Crunchyroll.png" },
    ],
  },
  {
    name: "Social",
    links: [
      { name: "Facebook", url: "https://www.facebook.com", icon: "facebook.png" },
      { name: "Reddit", url: "https://www.reddit.com", icon: "Reddit.png" },
      { name: "Twitter", url: "https://x.com", icon: "Twitter.png" },
      { name: "Instagram", url: "https://www.instagram.com", icon: "Instagram.png" },
      { name: "GitHub", url: "https://github.com", icon: "Github.png" },
    ],
  },
];

const BLOOMS = ["daisy", "round", "star"];
let bloomIndex = 0;

function renderLink({ name, url, icon }) {
  const bloom = BLOOMS[bloomIndex++ % BLOOMS.length];
  const item = document.createElement("li");
  item.innerHTML = `
    <a>
      <span class="flower day-only" aria-hidden="true">
        <svg class="bloom"><use href="#bloom-${bloom}"/></svg>
        <img alt="">
      </span>
      <span class="label"></span>
    </a>`;
  item.querySelector("a").href = url;
  item.querySelector("img").src = `Assets/${icon}`;
  item.querySelector(".label").textContent = name;
  return item;
}

function renderGroup({ name, links }) {
  const section = document.createElement("section");
  const heading = document.createElement("h2");
  const list = document.createElement("ul");
  heading.textContent = name;
  list.append(...links.map(renderLink));
  section.append(heading, list);
  return section;
}

document.getElementById("links").append(...LINK_GROUPS.map(renderGroup));
