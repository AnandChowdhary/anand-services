const Sitemapper = require("sitemapper");

const websiteUrl = "https://anandchowdhary.com";
const waybackMachineUrl = "http://web.archive.org/save/";
const sitemap = new (Sitemapper.default || Sitemapper)();

module.exports = (req, res) => {
	const url = waybackMachineUrl + (req.body.url || websiteUrl);
	sitemap.fetch(`${websiteUrl}/sitemap.xml`).then(result => {
		const sites = result.sites;
		res.json({ pages: sites.length });
		for (let i = 0; i < sites.length; i++) {
			fetch(waybackMachineUrl + sites[i])
				.then(() => console.log("done", sites[i]))
				.catch(error => console.log("failed", sites[i], error.message));
		}
	});
};
