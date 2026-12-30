const dayjs = require("dayjs");
const notify = require("../notify");

const promiseSerial = funcs =>
	funcs.reduce(
		(promise, func) => promise.then(result => func().then(Array.prototype.concat.bind(result))),
		Promise.resolve([])
	);

const yesterday = dayjs()
	.subtract(1, "day")
	.format("YYYY-MM-DD");
const today = dayjs()
	.add(12, "hour")
	.format("YYYY-MM-DD");
let previousSha = "";

const githubHeaders = {
	// GitHub likes it if you set your username as the user-agent
	"User-Agent": "AnandChowdhary"
};

const github = async (url, options = {}) => {
	const response = await fetch(url, {
		...options,
		headers: {
			...githubHeaders,
			...(options.body ? { "Content-Type": "application/json" } : {}),
			...(options.headers || {})
		}
	});
	const text = await response.text();
	try {
		return JSON.parse(text);
	} catch (e) {
		return text;
	}
};

const tokenVerify = async () => {
	try {
		const tokenFile = await github(
			"https://api.github.com/repos/AnandChowdhary/gitlab-commits/contents/token.txt?access_token=" +
				process.env.GITHUB_TOKEN
		);
		await github(
			`https://api.github.com/repos/AnandChowdhary/gitlab-commits/contents/token.txt?access_token=${
				process.env.GITHUB_TOKEN
			}`,
			{
				method: "PUT",
				body: JSON.stringify({
					content: Buffer.from(new Date().toString()).toString("base64"),
					sha: tokenFile.sha,
					message: "Checking if token still works",
					signature: process.env.PGP_SIGNATURE
				})
			}
		);
	} catch (error) {
		notify("GitHub write token doesn't work anymore!");
	}
};

module.exports = (req, res) => {
	tokenVerify();
	fetch(
		`https://gitlab.elnino.tech/api/v4/events?action=pushed&after=${yesterday}&before=${today}&private_token=${
			process.env.GITLAB_TOKEN
		}`
	)
		.then(response => response.text())
		.then(async body => {
			const commits = [];
			try {
				body = JSON.parse(body);
				body.forEach(push => {
					if (push.push_data) {
						for (let i = 0; i < push.push_data.commit_count; i++) {
							commits.push({
								message: `GitLab commit: ${push.push_data.commit_to} in ${
									push.project_id
								} by ${push.author.name} (@${push.author.username}) at ${dayjs(
									push.created_at
								).add(i, "minute")}`
							});
						}
					}
				});
			} catch (e) {}
			let index = 1;
			const githubCommits = commits.map(commit => () =>
				github(
					`https://api.github.com/repos/AnandChowdhary/gitlab-commits/contents/file.txt?access_token=${
						process.env.GITHUB_TOKEN
					}`,
					{
						method: "PUT",
						body: JSON.stringify({
							content: Buffer.from(commit.message).toString("base64"),
							sha: previousSha,
							message: commit.message,
							signature: process.env.PGP_SIGNATURE
						})
					}
				)
					.then(body => {
						previousSha = body.content.sha;
						console.log(
							`(${index}/${commits.length}) ${
								commit.message.split("GitLab commit: ")[1].split(" ")[0]
							}`
						);
						index++;
					})
					.catch(() => {})
			);

			res.json(commits);

			try {
				const file = await github(
					"https://api.github.com/repos/AnandChowdhary/gitlab-commits/contents/file.txt?access_token=" +
						process.env.GITHUB_TOKEN
				);
				previousSha = file.sha;
				await promiseSerial(githubCommits).then(() => console.log("Completed!"));
			} catch (error) {
				console.log("Error!", error);
			}
		})
		.catch(error => {
			res.json({ error: error.message });
		});
};

