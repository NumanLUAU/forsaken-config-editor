local survivorConfig = {

	--// stuff for the shop
	DisplayName = "Hakka701";
	Quote = 'HOW DO YOU KNOW MY NAME!! !';
	Credits = "";
	Class = "Support"; --// Sentinel | Support } Survivalist
	RenderImage = "rbxassetid://140166910547019";
	Price = 0;

	Exclusive = false; --// sold in the shop

	--// basic stuff
	Health = 80;
	Speed = 12;

	--// abilities
	CalloutCooldown = 35;
	CalloutWindup = 0.6; --// time before the callout actually lands, configurable so it can be tuned for balance
	CalloutBlindDuration = 3;
	CalloutDeafenDuration = 3;
	CalloutRevealDuration = 6;

	RapCooldown = 40;
	RapWindup = 0.8; --// time before the heal & highlight actually kick in, configurable so it can be tuned for balance
	RapHealDuration = 5;
	RapHealPerSecond = 7;
	RapHealReductionPerExtraHakka = 0.2; --// each extra hakka in the server makes the heal 20% weaker (never below 20% of the heal), so it isn't overpowered

	--// passive: "No one hurts the star of the show!"
	--// every PassiveYellsNeeded callouts that land on the killer give her PassiveOverheal overheal (the blue health bar), up to PassiveOverhealCap in total
	PassiveYellsNeeded = 3;
	PassiveOverheal = 10;
	PassiveOverhealCap = 30;
	PassiveReductionPerExtraHakka = 0.25; --// each extra hakka in the round makes the overheal she gets 25% smaller
	PassiveMinFactor = 0.25; --// ...but never smaller than 25% of it

	--// sound effects (asset ids)
	Sounds = {
		Callout = "rbxassetid://112320927488728"; --// "how do you know my name", played when she calls the killer out
		Rap = "rbxassetid://97659555597156";
	};

	--// sound effects that play whenever an ability is used (paste an id in; "" = no sound). a list of ids picks one at random each time
	AbilityUseSounds = {
		["Callout"] = "";
		["Rap"] = "";
	};

	Animations = {
		--// movement: this survivor's own animations (they started as copies of the shared defaults; change them here & only this survivor changes)
		Idle = "rbxassetid://74379092543103";
		Walk = "rbxassetid://132347504436648";
		Run = "rbxassetid://98394947248727";
		InjuredIdle = "rbxassetid://116753896227540"; --// below half health
		InjuredWalk = "rbxassetid://83609817462995";
		InjuredRun = "rbxassetid://120841994985947";
		--// optional: Jump / Fall (and InjuredJump / InjuredFall) are played too when they're set
		--// optional: Dead = "rbxassetid://..."; --// played the moment the survivor dies

		["Callout"] = "rbxassetid://107349258871118", --// placeholder animation
		["Rap"] = "rbxassetid://136598196662570"
	};

	--// facial expressions
	Expressions = {
		Happy = "rbxassetid://82352706847042"; --// emote or when healed
		Default = "rbxassetid://131146279565447"; --// idle
		Hurt = "rbxassetid://102242636984676"; --// taking damage
		Injured = "rbxassetid://102242636984676"; --// health below 50%
		Dead = "rbxassetid://74682120145174"; --// dead
		Taunt = "rbxassetid://0"; --// placeholder, shown during the callout windup
		Rapping = "rbxassetid://117511132318279"; --// placeholder, shown while she sways & raps
	};

	--// card (survivors only)
	--// optional: the survivor's card in the top left tray. the card shows a 3D copy of them that changes with what happens to them:
	--//   normal (Full): idle animation & normal face, they should move a little instead of just staring at the screen.
	--//   chase: the card goes vintage red. Chase face / animation are optional & only show at full health.
	--//   low health (Half, at or under LowHealth): a hurt / worried face & animation that fit their personality.
	--//   healed back above the low health line: the normal idle animation & face again.
	--//   dead: the Dead face & every animation stops, they just stare at the screen.
	--// Hurt is the face / animation for a moment after taking damage (no Hurt animation = nothing plays & the current one keeps going).
	--// leave a value as "rbxassetid://0" (or remove it) to fall back to Expressions (Default / Injured / Hurt / Dead) & Animations (Idle / InjuredIdle).
	--// no Half face / animation = keeps the Full one. a skin's Config can have its own Card too. the red vignette & the DEAD text need no setup.
	Card = {

		--// 1 = the normal framing. above 1 zooms out (use it for a big / full body character that fills the card), below 1 zooms in.
		Zoom = 1;

		--// the Half face & animation are used at or under this much health (0.5 = 50%).
		LowHealth = 0.5;

		--// how many seconds the Hurt face shows after taking damage.
		HurtTime = 0.75;

		--// faces (decal images).
		Faces = {
			Full = "rbxassetid://131146279565447";
			Half = "rbxassetid://102242636984676";
			Hurt = "rbxassetid://102242636984676";
			Chase = "rbxassetid://0";
			Dead = "rbxassetid://74682120145174";
		};

		--// animations. Full, Half & Chase loop, Hurt plays once over them. nothing plays once they are dead.
		Animations = {
			Full = "rbxassetid://74379092543103";
			Half = "rbxassetid://116753896227540";
			Hurt = "rbxassetid://116753896227540";
			Chase = "rbxassetid://98394947248727";
		};
	};
}

--// interaction texts
survivorConfig.TextInteractions = {
	Requests = {
		ElliotPizza = {
			`N-Need pizza..!`;
			`I r-really could use some pizza...`;
			`P-Pizza..! Please!!`;
			`Need pizza! Quick!!`;
			`I-I need pizza..!`;
		};
		BuildermanSentry = {
			`Get the sentry going over here..!`;
			`O-Over here! Sentry!`;
			`Sentry here..!`;
			`Place a sentry here..!`;
			`N-Need a sentry!`;
		};
		BuildermanDispenser = {
			`G-Get the dispenser going over here..!`;
			`Dispenser! H-Here..!`;
			`Need a d-dispenser over here!`;
			`Dispenser here..!`;
			`Place the dispenser here! H-Hurry!!`;
		};
		DusekkarProtection = {
			`P-Protect me with your force field..!`;
			`I need some magic..! P-Please..!`;
			`C-Cast your force field..!`;
			`N-need a defense..!`;
			`Cast your magical shield..!`;
		};
	};
	Thanks = {
		Regular = {
			`T-Thank you..`;
			`Thanks..`;
			`Phew.. t-thanks..`;
			`Thank you...`;
			`I-I dunno how I could repay you..`;
			`Thank you..!`;
		}
	}
}

--[[

Divider:

{
	Separator = "ABILITIES";
}

Header, Text, Quote and Image:

{
	Header = "Header Text"; --// REQUIRED, DONT DELETE OR GAME BREAKS

	Quote = "Tiny Gray Text"; --// OPTIONAL LINE, YOU CAN REMOVE THIS TO NOT HAVE A QUOTE

	Text = `Line 1\nLine 2\nLine 3\n`; --// Three lines show Line 1 Line 2 and Line 3 (NOTE: \n is invisible. it tells roblox start new line from here)

	Image = "rbxassetid://0" --// OPTIONAL IMAGE, YOU CAN REMOVE THIS TO NOT HAVE A IMAGE
};

Line 1
Line 2
Line 3

]]

local survivorName = survivorConfig.DisplayName
survivorConfig.Information = {
	{
		Separator = "GENERAL INFO";
	};

	{
		Header = "Hakka701";
		Text = `A loudmouthed support at heart, Hakka701 isn't afraid to call out the killer, and knows how to keep the team moral up with a good rap.\n`
	};

	{
		Header = "STATS";
		Text = `Difficulty: ★★★☆☆\n`..
			`Health: {survivorConfig.Health or 100}\n`..
			`Regular Speed: {survivorConfig.Speed or 12}\n`..
			`Sprinting Speed: {survivorConfig.SprintSpeed or 26}\n`..
			`Max Stamina: {survivorConfig.MaxStamina or 100}\n`..
			`Stamina Loss per sec: {survivorConfig.StaminaLoss or 10}\n`..
			`Stamina Gain per sec: {survivorConfig.StaminaGain or 20}\n`
	};

	{
		Separator = "ABILITIES";
	};

	{
		Image = "rbxassetid://89944930481359";
		Header = "Callout";
		Quote = survivorConfig.Quote;
		Text = `Cooldown: {survivorConfig.CalloutCooldown}s\n`..
			`{survivorName} calls out the killer, blinding them for {survivorConfig.CalloutBlindDuration}s and deafening them for {survivorConfig.CalloutDeafenDuration}s if it hits.\n`..
			`The killer's aura is also revealed to every survivor for {survivorConfig.CalloutRevealDuration}s.\n`
	};
	{
		Image = "rbxassetid://135642308875589";
		Header = "Rap";
		Text = `Cooldown: {survivorConfig.RapCooldown}s\n`..
			`{survivorName} sways back and forth and raps, healing every survivor for {survivorConfig.RapHealPerSecond} HP/s over {survivorConfig.RapHealDuration}s.\n`..
			`{survivorName} is highlighted to survivors for the duration of the heal. Getting hit while rapping cuts the rap short.\n`..
			`Healing is reduced by {survivorConfig.RapHealReductionPerExtraHakka*100}% for every extra {survivorName} in play.\n`
	};

	{
		Separator = "PASSIVE";
	};

	{
		Header = "No one hurts the star of the show!";
		Quote = "Passive";
		Text = `Every {survivorConfig.PassiveYellsNeeded} callouts that land on the killer give {survivorName} {survivorConfig.PassiveOverheal} overheal, shown as a blue health bar over the red one. It caps at {survivorConfig.PassiveOverhealCap}.\n`..
			`The overheal is {survivorConfig.PassiveReductionPerExtraHakka*100}% smaller for every extra {survivorName} in play.\n`
	}
}

return survivorConfig
