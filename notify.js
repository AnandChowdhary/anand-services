// Sends an IFTTT notification to my phone
module.exports = text => {
	fetch(
		"https://maker.ifttt.com/trigger/notification_endpoint/with/key/cIslveLjbfBDQsMx1-toPLh1VpRquJBDLp8NCddG2wN",
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ value1: text, value2: "", value3: "" })
		}
	).catch(error => console.log("notify failed", error.message));
};
