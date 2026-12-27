import ipaddr from "ipaddr.js";

export function publicHost(name) {
	const host = name.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
	if (!ipaddr.isValid(host)) return host.includes(".") && !/(^|\.)(localhost|local|internal|home|lan|arpa)$/.test(host);
	const ip = ipaddr.parse(host);
	return ip.range() === "unicast" && (ip.kind() === "ipv4" || ip.match(ipaddr.parse("2000::"), 3));
}

export function canRead(url, policy) {
	if (!url || !publicHost(url.hostname) || url.username || url.password) return false;
	if (policy.origins.length) return url.protocol === "https:" && policy.origins.includes(url.origin);
	return policy.enabled && !url.port && ["http:", "https:"].includes(url.protocol);
}
