import dns from "node:dns";

/**
 * Some home routers can't find Neon's addresses, which looks like a database error.
 * When the normal lookup finds nothing for *.neon.tech, ask Cloudflare and Google instead.
 * Certificates are still checked, so a wrong answer can't redirect the connection.
 */
type Done = (error: NodeJS.ErrnoException | null, address?: string | dns.LookupAddress[], family?: number) => void;
type Lookup = (host: string, options: dns.LookupOptions, done: Done) => void;

const store = globalThis as unknown as { __dnsFallback?: boolean };
// Cloudflare Workers look names up themselves and have no dns.Resolver.
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

if (!store.__dnsFallback && !onWorkers) {
  store.__dnsFallback = true;
  const normal = dns.lookup as unknown as Lookup;
  const resolver = new dns.Resolver({ timeout: 2000, tries: 2 });
  resolver.setServers(["1.1.1.1", "8.8.8.8"]);

  const lookup = (host: string, given: dns.LookupOptions | number | Done, callback?: Done) => {
    const done = (typeof given === "function" ? given : callback) as Done;
    const options = typeof given === "object" ? given : typeof given === "number" ? { family: given } : {};
    normal(host, options, (error, address, family) => {
      if (!error || !host.endsWith(".neon.tech")) return done(error, address, family);
      resolver.resolve4(host, (failed, found) => {
        if (failed || !found.length) return done(error);
        if (options.all) return done(null, found.map((item) => ({ address: item, family: 4 })));
        done(null, found[0], 4);
      });
    });
  };
  dns.lookup = Object.assign(lookup, dns.lookup) as unknown as typeof dns.lookup;
}
