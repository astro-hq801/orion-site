// Shared site code: Supabase client, account helpers, nav and footer.
const cfg = window.ORION;
const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

const BUNDLES = [
	{ id: "onyx", name: "Onyx", price: "$2.99", blurb: "Crew and cargo capsules, a 9-engine booster, upper stage and solar trunk." },
	{ id: "onyx2", name: "Onyx II", price: "$2.99", blurb: "Reusable booster with folding legs, a 4-seat capsule, cargo, lander and crew trunks.", earn: true },
	{ id: "puscka", name: "Puscka", price: "$2.99", blurb: "A 2-seat cockpit, nose cone, tank, engine, fins and decoupler." },
	{ id: "puscka2", name: "Puscka II", price: "$2.99", blurb: "A winged spaceplane on top of its own tank, engine, fins and decoupler.", earn: true },
	{ id: "phoenix", name: "Phoenix", price: "$2.99", blurb: "A tug with a magnet boom that grabs any port size to move craft in orbit." },
	{ id: "shuttle", name: "Shuttle", price: "$2.99", blurb: "Orbiter with cockpit, cargo bay and wings, fuselage tank and long solid boosters." },
];
const ALL_PACK = { id: "all", name: "All-pack", price: "$9.99", blurb: "Every bundle above, plus every bundle we add later." };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const emailFor = (username) => `${username.trim().toLowerCase()}@${cfg.emailDomain}`;
const $ = (sel) => document.querySelector(sel);

function showMsg(el, kind, text) {
	el.className = `msg show ${kind}`;
	el.textContent = text;
}

async function currentUser() {
	const { data } = await sb.auth.getSession();
	return data.session?.user ?? null;
}

function usernameOf(user) {
	return user?.user_metadata?.username ?? user?.email?.split("@")[0] ?? "";
}

async function signIn(username, password) {
	const { error } = await sb.auth.signInWithPassword({ email: emailFor(username), password });
	if (error) throw new Error(error.message === "Invalid login credentials" ? "Wrong username or password." : error.message);
}

async function signUp(username, password) {
	if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) throw new Error("Usernames are 3–20 letters, numbers or _.");
	const { data: free, error: rpcErr } = await sb.rpc("username_available", { p_username: username });
	if (rpcErr) throw new Error("Could not check that username. Try again.");
	if (free === false) throw new Error("That username is already taken.");
	const { data, error } = await sb.auth.signUp({ email: emailFor(username), password, options: { data: { username } } });
	if (error) throw new Error(error.message);
	if (!data.session) throw new Error("Account created, but email confirmation is switched on in Supabase.");
}

async function ownership() {
	const user = await currentUser();
	if (!user) return { owned: new Set(), creator: false };
	const [p, c] = await Promise.all([
		sb.from("bundle_purchases").select("bundle_id"),
		sb.from("creators").select("user_id").eq("user_id", user.id),
	]);
	return { owned: new Set((p.data ?? []).map((r) => r.bundle_id)), creator: (c.data?.length ?? 0) > 0 };
}

async function buy(bundleId) {
	const { data, error } = await sb.functions.invoke("create-checkout", { body: { bundle: bundleId } });
	if (error) {
		let text = "Checkout could not start.";
		try { text = (await error.context.json()).error ?? text; } catch { }
		throw new Error(text);
	}
	location.href = data.url;
}

function releaseUrl() {
	return `https://github.com/${cfg.githubRepo}/releases/latest`;
}

async function renderChrome(active) {
	const user = await currentUser();
	const nav = document.createElement("nav");
	nav.className = "top";
	const link = (href, id, text) => `<a href="${href}" class="${active === id ? "on" : ""}">${text}</a>`;
	nav.innerHTML = `<div class="wrap">
		<a class="brand" href="index.html"><img src="assets/orion_icon.svg" alt=""><span>ORION</span></a>
		<div class="links">
			${link("index.html#features", "home", "Game")}
			${link("shop.html", "shop", "Shop")}
			${link("mods.html", "mods", "Mods")}
			${link("account.html", "account", user ? esc(usernameOf(user)) : "Sign in")}
		</div></div>`;
	document.body.prepend(nav);
	const foot = document.createElement("footer");
	foot.innerHTML = `<div class="wrap"><span>© ${new Date().getFullYear()} ORION</span>
		<span><a href="${releaseUrl()}">Download</a> · <a href="mods.html">Mods</a> · <a href="https://github.com/${cfg.githubRepo}">GitHub</a></span></div>`;
	document.body.append(foot);
	document.querySelectorAll("[data-download]").forEach((a) => (a.href = releaseUrl()));
	return user;
}
