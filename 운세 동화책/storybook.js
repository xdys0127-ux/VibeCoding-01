(function() {
	// src/fortune-scene.ts
	const staging = [
		[
			77,
			6,
			20
		],
		[
			20,
			10,
			26
		],
		[
			75,
			45,
			17
		],
		[
			40,
			10,
			52
		],
		[
			78,
			12,
			28
		],
		[
			23,
			10,
			37
		],
		[
			18,
			6,
			31
		],
		[
			27,
			40,
			32
		],
		[
			32,
			8,
			38
		],
		[
			19,
			6,
			30
		]
	];
	function illustrate(book, index) {
		const host = document.createElement("span");
		host.className = "fortune-illustration";
		const frame = document.createElement("span");
		frame.className = "fortune-frame";
		const plate = new Image();
		plate.className = "fortune-plate";
		plate.draggable = false;
		plate.alt = index < 0 ? book.guest.who + "의 동화책 표지" : book.pages[index].alt;
		plate.src = index < 0 ? book.cover : book.pages[index].image;
		const actor = new Image();
		actor.className = "fortune-puppet";
		actor.draggable = false;
		actor.alt = "";
		actor.src = book.puppet;
		const [left, bottom, width] = index < 0 ? book.cover.endsWith("/well.webp") ? [
			46,
			10,
			61
		] : [
			30,
			8,
			47
		] : staging[index];
		actor.style.left = left - width / 2 + "%";
		actor.style.bottom = bottom + "%";
		actor.style.width = width + "%";
		frame.append(plate, actor);
		if (index === 7) {
			frame.dataset.challenge = book.action;
			const glow = document.createElement("span");
			glow.className = "fortune-lantern";
			glow.setAttribute("aria-hidden", "true");
			frame.append(glow);
		}
		host.append(frame);
		return {
			host,
			frame,
			plate,
			actor
		};
	}
	function greet(actor, book) {
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		actor.getAnimations().forEach((animation) => animation.cancel());
		const motions = [
			"none",
			...book.guest.motion,
			"none"
		];
		actor.animate(motions.map((transform) => ({ transform })), {
			duration: 850,
			easing: "ease-in-out"
		});
	}
	const endings = {
		listen: "목소리가 가리킨 자리에서 등불이 반짝였어요. 손님이 “그래, 거기야!” 하고 대답했어요.",
		rest: "가쁜 숨이 잦아들었어요. 등 속의 불씨도 동그랗게 살아나고 일행은 다시 걸었어요.",
		remember: "편지의 단서가 꼭 맞았어요. 일행은 아까 왔던 길을 알아보고 등불을 들었어요.",
		choose: "대문 하나에 빛을 모으자 돌아오는 길이 눈 속에서도 또렷해졌어요.",
		fold: "양쪽 귀퉁이가 포개지자 등이 둥글게 부풀었어요. 흔들리던 빛이 환해졌어요.",
		cross: "불빛이 마지막 돌에 닿았어요. 바로 뒤에서 손님이 다리를 건넜어요.",
		share: "바람을 가린 손과 등을 든 손이 만났어요. 그림자들이 나란히 다리 끝에 닿았어요."
	};
	function sceneActivity(book, index, scene, completed) {
		const box = document.createElement("div");
		box.className = "fortune-activity";
		const controls = document.createElement("div");
		controls.className = "fortune-choices";
		const note = document.createElement("p");
		note.setAttribute("role", "status");
		box.append(controls, note);
		function button(label, action) {
			const el = document.createElement("button");
			el.type = "button";
			el.textContent = label;
			el.addEventListener("click", action);
			controls.append(el);
			return el;
		}
		const isEncounter = index === 3;
		const outcome = isEncounter ? book.guest.reveal : endings[book.action];
		function complete() {
			completed.add(index);
			scene.frame.dataset.finished = "true";
			note.textContent = outcome;
			controls.replaceChildren();
			if (isEncounter) button(book.guest.invite, () => greet(scene.actor, book));
			greet(scene.actor, book);
		}
		function options(prompt, labels, answer) {
			note.textContent = prompt;
			for (const label of labels) button(label, () => {
				if (label === answer) complete();
				else note.textContent = "다시 살펴볼까요? " + prompt;
			});
		}
		function twoSteps(first, second, result) {
			const step = button(first, () => {
				if (step.textContent === second) return complete();
				step.textContent = second;
				note.textContent = result;
				scene.frame.dataset.step = "one";
				greet(scene.actor, book);
			});
		}
		function slider(label, target, update) {
			const input = document.createElement("input");
			input.type = "range";
			input.min = "0";
			input.max = "4";
			input.value = "0";
			input.setAttribute("aria-label", label);
			note.textContent = label;
			input.addEventListener("input", () => {
				const value = Number(input.value);
				update(value);
				if (value === target) complete();
			});
			controls.append(input);
		}
		function encounter() {
			switch (book.sign) {
				case "taurus":
					slider("보리와 눈을 오른쪽 끝까지 밀어요.", 4, (n) => {
						scene.actor.style.translate = n * 4 + "%";
					});
					break;
				case "libra":
					scene.actor.style.rotate = "-12deg";
					slider("눈금을 가운데에 맞춰 누리의 저울을 바로 세워요.", 2, (n) => {
						scene.actor.style.rotate = (n - 2) * 6 + "deg";
					});
					break;
				case "aquarius":
					slider("손잡이를 끝까지 옮겨 물동이를 기울여요.", 4, (n) => {
						scene.actor.style.rotate = -n * 5 + "deg";
					});
					break;
				case "gemini":
					twoSteps("두리의 신호 보내기", "나리의 답신 보내기", "똑똑! 이번에는 나리 차례예요.");
					break;
				case "capricorn":
					twoSteps("첫 디딤돌 밟기", "높은 디딤돌 오르기", "앞발이 닿았어요. 한 계단 더 올라요.");
					break;
				case "sagittarius":
					twoSteps("솔의 활시위 당기기", "시위 놓기", "솔잎 위에 팽팽한 활줄이 떨려요.");
					break;
				case "scorpio":
					twoSteps("꼬리로 톡 두드리기", "또톡톡 답하기", "돌 밑에서 작은 메아리가 돌아왔어요.");
					break;
				case "virgo":
					options("이삭의 주머니에 남은 봄을 찾아요.", [
						"조약돌",
						"통통한 씨앗",
						"눈송이"
					], "통통한 씨앗");
					break;
				default: button(book.guest.invite, complete);
			}
		}
		if (completed.has(index)) {
			scene.frame.dataset.finished = "true";
			note.textContent = outcome;
			if (isEncounter) button(book.guest.invite, () => greet(scene.actor, book));
			return box;
		}
		if (isEncounter) {
			encounter();
			return box;
		}
		switch (book.action) {
			case "listen":
				button("손님의 부탁 듣기", () => {
					controls.replaceChildren();
					options("“" + book.guest.wish + "” 이 말에 어떻게 답할까요?", ["일단 앞장서기", "손님이 볼 자리에서 등 들기"], "손님이 볼 자리에서 등 들기");
					controls.querySelector("button")?.focus({ preventScroll: true });
				});
				break;
			case "rest":
				button("함께 숨 고르기", () => {
					controls.hidden = true;
					note.textContent = "하나, 둘… 불씨가 둥글어질 때까지 잠깐 쉬어요.";
					scene.frame.dataset.step = "one";
					window.setTimeout(() => {
						if (box.isConnected) complete();
					}, 1800);
				});
				break;
			case "remember":
				options("봉투에 그려졌던 단서를 찾아요.", [
					"감나무 잎",
					book.guest.clue,
					"흰 찻잔"
				], book.guest.clue);
				break;
			case "choose":
				options("돌아오는 손님에게 먼저 밝혀 줄 곳은 어디일까요?", [
					"우물 바닥",
					"돌담 뒤",
					"우체국 대문"
				], "우체국 대문");
				break;
			case "fold":
				twoSteps("왼쪽 귀퉁이 접기", "오른쪽 귀퉁이 포개기", "한쪽 종이가 섰어요. 반대쪽도 포개 주세요.");
				break;
			case "cross":
				slider("불빛을 오른쪽 끝 돌까지 옮겨 주세요.", 4, (n) => {
					scene.frame.style.setProperty("--lamp-left", 27 + n * 12 + "%");
				});
				break;
			case "share": twoSteps("소울이가 바람 막기", "손님이 등 들어 주기", "이제 불씨가 안전해요. 함께 등을 들어요.");
		}
		return box;
	}
	// src/fortune-page-turn.ts
	function openCover(stage, cover, spread, mobile) {
		const closed = cover.getBoundingClientRect();
		const closedLeft = closed.left - stage.getBoundingClientRect().left;
		stage.dataset.turning = "cover";
		spread.hidden = false;
		const opened = spread.getBoundingClientRect();
		const spine = mobile ? 0 : opened.width / 2;
		const pageWidth = opened.width - spine;
		const lining = document.createElement("div");
		lining.className = "fortune-cover-lining";
		lining.setAttribute("aria-hidden", "true");
		if (!mobile) {
			lining.append(spread.firstElementChild.cloneNode(true));
			lining.style.width = pageWidth + "px";
			lining.style.height = opened.height + "px";
			stage.append(lining);
		}
		return {
			draw(p) {
				const t = mobile ? 1 - Math.cos(Math.PI * p / 2) : (1 - Math.cos(Math.PI * p)) / 2;
				const x = closedLeft + (spine - closedLeft) * t;
				const w = closed.width + (pageWidth - closed.width) * t;
				const h = closed.height + (opened.height - closed.height) * t;
				const angle = -(mobile ? 90 : 180) * p;
				stage.style.height = h + "px";
				stage.style.perspectiveOrigin = x + "px " + h / 2 + "px";
				spread.style.transform = `translateX(${x - spine}px) scale(${w / pageWidth}, ${h / opened.height})`;
				cover.style.transform = `translateX(${x}px) scale(${w / closed.width}, ${h / closed.height}) rotateY(${angle}deg)`;
				cover.style.visibility = angle > -90 ? "visible" : "hidden";
				if (!mobile) {
					lining.style.transform = `translateX(${x}px) scale(${w / pageWidth}, ${h / opened.height}) rotateY(${angle}deg)`;
					lining.style.visibility = angle <= -90 ? "visible" : "hidden";
				}
			},
			finish(commit) {
				cover.hidden = commit;
				spread.hidden = !commit;
				lining.remove();
				stage.style.removeProperty("height");
				stage.style.removeProperty("perspective-origin");
				cover.style.removeProperty("visibility");
				cover.style.removeProperty("transform");
				spread.style.removeProperty("transform");
			}
		};
	}
	function foldPaper(stage, spread, nextPage, direction, mobile) {
		const oldHeight = spread.getBoundingClientRect().height;
		const layer = document.createElement("div");
		layer.className = "fortune-turn-layer";
		layer.inert = true;
		layer.setAttribute("aria-hidden", "true");
		const underneath = spread.cloneNode(false);
		underneath.classList.add("fortune-underneath");
		underneath.append(...nextPage);
		layer.append(underneath);
		const outgoing = Array.from(spread.children);
		const rightToLeft = direction > 0;
		const movingSide = rightToLeft ? 1 : 0;
		const leaf = document.createElement("div");
		leaf.className = "fortune-leaf";
		leaf.dataset.side = mobile ? "single" : rightToLeft ? "right" : "left";
		function surface(name, contents) {
			const face = document.createElement("div");
			face.className = "fortune-paper-face " + name;
			face.append(...contents.map((node) => node.cloneNode(true)));
			return face;
		}
		const front = surface("fortune-front", mobile ? rightToLeft ? outgoing : nextPage : [outgoing[movingSide]]);
		const reverse = surface("fortune-reverse", mobile ? [] : [nextPage[1 - movingSide]]);
		if (!mobile || !rightToLeft) {
			const fixed = surface("fortune-stationary", mobile ? outgoing : [outgoing[1 - movingSide]]);
			fixed.dataset.side = mobile ? "single" : rightToLeft ? "left" : "right";
			fixed.style.height = oldHeight - 2 + "px";
			layer.append(fixed);
		}
		leaf.append(front, reverse);
		layer.append(leaf);
		stage.append(layer);
		const newHeight = underneath.getBoundingClientRect().height;
		layer.style.minHeight = Math.max(oldHeight, newHeight) + "px";
		function draw(progress) {
			const p = Math.max(0, Math.min(1, progress));
			const t = (1 - Math.cos(Math.PI * p)) / 2;
			const height = oldHeight + (newHeight - oldHeight) * t;
			stage.style.height = height + "px";
			leaf.style.height = height - 2 + "px";
			const angle = mobile ? -90 * (rightToLeft ? p : 1 - p) : -direction * 180 * p;
			leaf.style.transform = `rotateY(${angle}deg)`;
			front.style.visibility = Math.abs(angle) < 90 ? "visible" : "hidden";
			reverse.style.visibility = !mobile && Math.abs(angle) >= 90 ? "visible" : "hidden";
			leaf.style.setProperty("--turn-shadow", String(Math.sin(Math.PI * p)));
		}
		draw(0);
		return {
			draw,
			finish(commit) {
				if (commit) spread.replaceChildren(...nextPage);
				layer.remove();
				stage.style.removeProperty("height");
			}
		};
	}
	// src/fortune-verdict.ts
	const opening = /\b(opportunit\w*|reward\w*|success\w*|support\w*|growth|progress|prosper\w*|confiden\w*|promising|optimis\w*|encourag\w*|positiv\w*|hopeful|strengthen\w*|favo[u]?rable)\b/gi;
	const caution = /\b(challeng\w*|conflict\w*|stress\w*|difficult\w*|uncertain\w*|obstacle\w*|tension\w*|overwhelm\w*|caution\w*|struggle\w*|setback\w*|pressure\w*|risk\w*|exhaust\w*|worr(?:y|ies|ied))\b/gi;
	function hasSignal(sentence, pattern) {
		return [...sentence.matchAll(pattern)].some((match) => {
			const before = sentence.slice(0, match.index).replace(/’/g, "'");
			return !/\b(?:no|never|not|without|hardly|isn't|aren't|won't|can't)(?:\s+(?:any|very|much|more|many|enough|particularly|feel|feeling|be|a|major|real|need to))?\s+$/i.test(before);
		});
	}
	function scoreMonthly(text) {
		const sentences = text.split(/[.!?]+/).filter((sentence) => sentence.trim());
		const opportunities = sentences.filter((sentence) => hasSignal(sentence, opening)).length;
		const cautions = sentences.filter((sentence) => hasSignal(sentence, caution)).length;
		const score = Math.round(100 * (opportunities + 1) / (opportunities + cautions + 2));
		let outlook = "새로운 기회와 신경 써야 할 일이 고르게 나타나는 달로 읽혀요.";
		if (!opportunities && !cautions) outlook = "이번 원문에는 점수에 반영할 표현이 적어 중립으로 읽었어요.";
		else if (opportunities > cautions) outlook = "이번 달 운세에는 힘을 얻거나 한 걸음 나아갈 기회가 자주 등장해요.";
		else if (cautions > opportunities) outlook = "이번 달 운세에는 미리 살피면 좋을 부담과 변수가 자주 등장해요.";
		return {
			score,
			opportunities,
			cautions,
			outlook
		};
	}
	// src/fortune-guests.ts
	const guests = {
		aries: {
			who: "어린 양 몽실이",
			title: "몽실이와 첫 번째 불빛",
			clue: "돌돌 말린 털 한 올",
			beat: "톡, 토독",
			arrival: "우물돌 너머로 조그만 뿔 두 개가 솟았어요.",
			invite: "몽실이와 돌 넘기",
			reveal: "몽실이가 폴짝 뛰자 뿔에 매달렸던 눈 방울이 작은 종처럼 울렸어요.",
			wish: "동생이 처음 혼자 걷는 날, 어느 문으로 들어가야 할지 알려 주고 싶어요.",
			home: "작은 뿔 두 쌍이 나란히 불빛을 향해 폴짝 뛰었어요.",
			motion: ["translateY(-25%) rotate(-8deg)", "translateX(9%) rotate(4deg)"]
		},
		taurus: {
			who: "아기 황소 보리",
			title: "보리가 끌고 온 겨울",
			clue: "파란 목도리의 실 한 올",
			beat: "쿵, 사각",
			arrival: "우물가에서 파란 목도리를 두른 황소가 눈을 밀고 있었어요.",
			invite: "보리와 눈 밀기",
			reveal: "보리가 어깨를 낮추고 눈을 밀자 썰매가 지나갈 자리가 났어요.",
			wish: "제가 끄는 고구마 썰매가 눈 오는 밤에도 우체국 부엌을 찾게 해 주세요.",
			home: "보리가 김이 오르는 고구마 한 알을 소울이의 장갑에 쏙 넣어 주었어요.",
			motion: ["translateX(-12%) rotate(-12deg)", "translateX(10%) rotate(5deg)"]
		},
		gemini: {
			who: "쌍둥이 전령 두리와 나리",
			title: "두 통의 편지, 하나의 약속",
			clue: "두 빛깔 매듭실",
			beat: "똑똑, 딱딱",
			arrival: "우물 양쪽에서 노란 소매와 남빛 소매가 동시에 올라왔어요.",
			invite: "쌍둥이와 신호 나누기",
			reveal: "두리가 한 번, 나리가 두 번 몸을 기울였어요. 둘만 아는 인사였어요.",
			wish: "다른 마을로 편지를 전하러 가도 해 질 무렵엔 같은 곳에서 만나고 싶어요.",
			home: "서로 다른 길에서 걸어온 쌍둥이가 등 아래에서 두 손바닥을 짝 마주쳤어요.",
			motion: ["rotate(-15deg)", "rotate(15deg)"]
		},
		cancer: {
			who: "꽃게 집게별",
			title: "집게별의 옆걸음 우체국",
			clue: "반달 모양 종잇조각",
			beat: "딸깍, 딸깍",
			arrival: "붉은 집게 두 개가 우물돌 옆으로 비스듬히 나타났어요.",
			invite: "집게별과 옆걸음 걷기",
			reveal: "집게별이 옆으로 세 걸음 가더니 집게로 반달 모양을 만들었어요.",
			wish: "개울 가장자리를 따라 옆으로 걸어도 우체국에 닿는 길이 보이면 좋겠어요.",
			home: "집게별은 마지막 굽이까지 옆으로 걸어와 불빛 아래 반달 도장을 콕 찍었어요.",
			motion: ["translateX(-24%) rotate(-4deg)", "translateX(18%)"]
		},
		leo: {
			who: "아기 사자 해솔",
			title: "해솔의 조그만 해",
			clue: "햇살 빛 갈기 한 올",
			beat: "타닥, 어흥",
			arrival: "우물가에 조그만 해가 떴나 봐요. 해솔의 동그란 갈기였어요.",
			invite: "해솔과 갈기 털기",
			reveal: "해솔이 갈기를 부르르 털자 노란 털 위의 눈이 별가루처럼 흩어졌어요.",
			wish: "밤길이 무섭다는 친구들에게 제가 앞장서서 찾아갈 집을 보여 주고 싶어요.",
			home: "해솔은 대문 앞에서 갈기를 흔들었어요. 뒤따라온 친구들 얼굴에도 작은 해가 떴어요.",
			motion: ["rotate(-12deg) scale(1.12)", "rotate(13deg) scale(1.06)"]
		},
		virgo: {
			who: "밀밭지기 이삭",
			title: "이삭이 맡긴 씨앗",
			clue: "금빛 보리 까끄라기",
			beat: "사각, 사각",
			arrival: "밀 이삭을 안은 초록 저고리 아이가 우물가에서 종이 주머니를 세고 있었어요.",
			invite: "이삭과 씨앗 고르기",
			reveal: "이삭이 고개를 숙여 씨앗 하나를 골랐어요. 손바닥에 꼭 맞는 봄이었어요.",
			wish: "봄까지 씨앗을 맡아 줄 집이 필요해요. 눈 덮인 날에도 제가 다시 찾아올 수 있게요.",
			home: "이삭은 가장 통통한 씨앗을 대문 안쪽 화분에 심었어요.",
			motion: ["translateY(8%) rotate(-16deg)", "translateY(-6%) rotate(5deg)"]
		},
		libra: {
			who: "저울지기 누리",
			title: "누리와 기우뚱한 등불",
			clue: "작은 놋접시 자국",
			beat: "댕, 도롱",
			arrival: "우물 옆에서 은빛 머리의 아이가 놋저울을 양손으로 받치고 있었어요.",
			invite: "누리와 저울 맞추기",
			reveal: "한쪽으로 기울던 저울이 누리의 손 위에서 꼭 수평을 이루었어요.",
			wish: "다리 양쪽 마을에서 빌려 쓰는 저울이에요. 누구나 돌려놓을 곳을 찾았으면 해요.",
			home: "누리는 대문 아래 저울을 놓았어요. 두 마을의 발자국이 양쪽에서 모여들었어요.",
			motion: ["rotate(-17deg)", "rotate(10deg)"]
		},
		scorpio: {
			who: "보랏빛 전갈 초롱",
			title: "초롱이 숨겨 둔 신호",
			clue: "꼬리 끝으로 그린 작은 점",
			beat: "톡, 또톡톡",
			arrival: "우물돌 틈에서 보랏빛 꼬리가 둥글게 말렸다 펴졌어요.",
			invite: "초롱과 꼬리 신호 보내기",
			reveal: "초롱이 꼬리를 말아 톡, 또톡톡 신호를 보냈어요. 작은 소리가 돌 밑까지 닿았어요.",
			wish: "우리 식구는 돌 밑에서 살아요. 땅 가까이에서도 우체국 불빛을 보고 싶어요.",
			home: "초롱은 돌 틈에서 불빛을 올려다보고 꼬리 끝으로 답장을 두드렸어요.",
			motion: ["rotate(16deg) translateY(-5%)", "rotate(-9deg) translateX(-8%)"]
		},
		sagittarius: {
			who: "숲길 궁수 솔",
			title: "솔이 겨눈 작은 별",
			clue: "솔잎 빛 활시위 실",
			beat: "팅, 티잉",
			arrival: "숲빛 옷을 입은 궁수가 활줄을 살짝 튕겼어요. 소리가 우물 안까지 맴돌았어요.",
			invite: "솔과 활시위 튕기기",
			reveal: "솔이 활을 들어 별을 가리켰어요. 빈 활시위에서 맑은 음 하나가 튀어나왔어요.",
			wish: "구름이 별을 덮어도 숲길에서 바라볼 표적 하나가 있으면 좋겠어요.",
			home: "솔은 활을 등에 메고 구름 아래 노란 별을 향해 곧장 걸었어요.",
			motion: ["rotate(-20deg) translateX(5%)", "rotate(6deg) translateX(-7%)"]
		},
		capricorn: {
			who: "산염소 바위",
			title: "바위의 마지막 디딤돌",
			clue: "이끼 빛 목도리 술",
			beat: "탁, 타닥",
			arrival: "긴 뿔을 가진 산염소가 우물가 돌 위에서 사뿐히 균형을 잡고 있었어요.",
			invite: "바위와 돌계단 오르기",
			reveal: "바위가 앞발을 올리고 뒷발을 모았어요. 높은 돌도 두 걸음이면 되었어요.",
			wish: "산마루를 내려오다 보면 맨 마지막 디딤돌이 안 보여요. 거기까지 빛이 닿을까요?",
			home: "바위는 마지막 디딤돌을 톡 밟고 불빛이 닿는 자리에 이끼 한 줌을 놓았어요.",
			motion: ["translate(-10%,-12%)", "translate(-18%,-27%) rotate(-5deg)"]
		},
		aquarius: {
			who: "물동이지기 여울",
			title: "여울의 달 한 동이",
			clue: "푸른 물동이가 남긴 물방울",
			beat: "찰랑, 똑",
			arrival: "푸른 머리의 아이가 우물에서 물동이를 살짝 기울였어요. 동이 안에 달이 하나 들어 있었어요.",
			invite: "여울과 물동이 기울이기",
			reveal: "여울이 동이를 기울이자 물에 비친 달이 가장자리까지 미끄러졌어요.",
			wish: "밤마다 물을 나를 때면 두 손이 꽉 차요. 등을 들지 않고도 돌아갈 문을 찾고 싶어요.",
			home: "여울이 불빛 아래 동이를 내려놓자 우체국 찻주전자에 맑은 물이 찰랑 찼어요.",
			motion: ["rotate(-23deg)", "rotate(8deg)"]
		},
		pisces: {
			who: "별물고기 금빛과 쪽빛",
			title: "두 물고기가 건넌 하늘",
			clue: "물결 모양 은빛 자국",
			beat: "포롱, 퐁",
			arrival: "금빛 지느러미와 쪽빛 지느러미가 달빛에 떠올랐어요. 밤하늘을 헤엄치는 물고기들이었어요.",
			invite: "두 물고기와 헤엄치기",
			reveal: "두 물고기가 꼬리를 맞대고 물결 한 줄을 그리며 공중을 헤엄쳤어요.",
			wish: "구름 속에서 서로 놓쳐도 함께 헤엄쳐 돌아올 빛 하나를 정하고 싶어요.",
			home: "금빛과 쪽빛은 등 주위를 한 바퀴 헤엄쳐 같은 동그라미 안에 나란히 잠들었어요.",
			motion: ["translate(-14%,-12%) rotate(-10deg)", "translate(13%,5%) rotate(7deg)"]
		}
	};
	// src/fortune-story.ts
	const signs = [
		[
			"aries",
			"양자리",
			"♈"
		],
		[
			"taurus",
			"황소자리",
			"♉"
		],
		[
			"gemini",
			"쌍둥이자리",
			"♊"
		],
		[
			"cancer",
			"게자리",
			"♋"
		],
		[
			"leo",
			"사자자리",
			"♌"
		],
		[
			"virgo",
			"처녀자리",
			"♍"
		],
		[
			"libra",
			"천칭자리",
			"♎"
		],
		[
			"scorpio",
			"전갈자리",
			"♏"
		],
		[
			"sagittarius",
			"사수자리",
			"♐"
		],
		[
			"capricorn",
			"염소자리",
			"♑"
		],
		[
			"aquarius",
			"물병자리",
			"♒"
		],
		[
			"pisces",
			"물고기자리",
			"♓"
		]
	];
	const signStarts = [
		321,
		420,
		521,
		621,
		723,
		823,
		923,
		1023,
		1122,
		1222,
		120,
		219
	];
	function signFromBirthday(birthday) {
		const [, month, day] = birthday.split("-").map(Number);
		const date = month * 100 + day;
		let selected = 9;
		let latest = 0;
		signStarts.forEach((start, index) => {
			if (start <= date && start > latest) {
				selected = index;
				latest = start;
			}
		});
		return signs[selected];
	}
	const themes = [
		{
			words: /\b(relationship\w*|listen\w*|communicat\w*|conversation\w*|compromis\w*|conflict\w*|friend\w*|family)\b/gi,
			label: "상대의 말을 끝까지 듣기",
			action: "listen",
			advice: "가까운 사람의 말에 평소보다 한 번 더 귀를 기울여 보세요. 의견이 엇갈릴 때는 상대가 가장 바라는 게 무엇인지 먼저 물어보면 대화의 실마리가 생겨요.",
			attempt: "“길을 잃었구나! 내가 데려다줄게.” 손님이 입을 달싹였지만 소울이는 벌써 앞서 걷고 있었어요.",
			choice: "이번엔 먼저 묻고 장갑 낀 손을 가만히 내밀었어요. 잠시 뒤 조그만 목소리가 나왔어요.",
			crossing: "“불빛이 어디까지 닿아야 할까?” 소울이는 난간에 기대어 귀를 기울였어요. 이번만큼은 자기 짐작대로 등을 걸지 않기로 했어요.",
			echo: "“차에 꿀 넣을까?” 소울이는 꿀단지를 기울이다 말고 기다렸어요. 대답이 돌아온 다음에야 딱 한 방울을 톡."
		},
		{
			words: /\b(rest|resting|recharg\w*|well-being|health\w*|patien\w*|breaks|balance|slow|overwhelm\w*|stress\w*|tired|relax\w*)\b/gi,
			label: "멈추고 숨을 고를 때 알아차리는 것",
			action: "rest",
			advice: "이번 달에는 일정을 채우는 일만큼 비워 두는 시간도 중요해요. 유난히 바쁜 날에는 다음 약속 앞에 잠깐 숨을 고를 여유를 남겨 보세요.",
			attempt: "“눈이 더 오기 전에, 얼른!” 소울이가 달리자 무리해서 따라오던 손님이 우물가에서 멈춰 섰어요. 하얀 입김만 자꾸 피어올랐어요.",
			choice: "소울이는 장갑에 앉은 눈을 털고 그 자리에 앉았어요. 나란히 입김을 하나, 둘, 셋 내뿜고 나니 손님에게도 말할 숨이 생겼어요.",
			crossing: "다리 한복판에서 바람이 거세졌어요. 소울이는 등을 들고 난간 곁에 앉았어요. 친구들이 한숨 돌리는 동안 얇아진 불씨도 숨을 고를 참이었어요.",
			echo: "찻잔을 밀어 주던 소울이는 손님이 졸고 있는 걸 보았어요. 조용히 뚜껑을 덮었지요. 차야 나중에 다시 데우면 되니까요."
		},
		{
			words: /\b(reflect\w*|nostalgi\w*|introspect\w*|look(?:ing)? back|look back|past year|memories|reminisc\w*)\b/gi,
			label: "지나온 길에서 다음 걸음의 단서 찾기",
			action: "remember",
			advice: "지금 마음에 걸리는 일이 있다면 비슷한 고비를 넘겼던 때를 떠올려 보세요. 그때 도움이 된 작은 습관 하나가 이번 달의 선택에도 단서가 될 수 있어요.",
			attempt: "소울이는 우물 옆에 새 화살표를 그렸어요. 눈 한 줌이 떨어지자 금세 하얘졌어요. 어제 그린 것도 바로 거기 있었는데 말이에요.",
			choice: "“아까 우릴 만나러 올 때 무엇을 남겼니?” 손님이 장갑 위에 편지 속 그림을 다시 그리기 시작했어요.",
			crossing: "다리 위에서 눈보라가 휘몰아쳤어요. 어느 갈림길에 표식을 두기로 했더라? 소울이는 봉투에 들어 있던 단서를 떠올렸어요.",
			echo: "소울이는 오늘을 기억하려고 새 봉투에 동그라미 둘을 그렸어요. 하나는 찻잔 자국, 하나는 그 옆에 내려놓은 등이었어요."
		},
		{
			words: /\b(prioriti\w*|organiz\w*|organis\w*|tasks?|practical|plans?|planning|goals?|responsibilit\w*|one by one|step by step|busy|juggling|routines?)\b/gi,
			label: "가장 필요한 한 가지부터 해 보기",
			action: "choose",
			advice: "여러 일이 한꺼번에 손을 잡아끄는 달이에요. 아침마다 꼭 마치고 싶은 일 하나를 먼저 고르면 뜻밖의 제안이 와도 내 속도를 지키기 쉬워요.",
			attempt: "소울이는 눈 위에 우물도, 감나무도, 돌다리도 그렸어요. 지도를 다 그리기도 전에 처음 그린 우물이 눈 속으로 쑥 들어가 버렸어요.",
			choice: "지도를 그리던 손을 폈어요. “딱 하나만 알려 줘. 제일 찾기 힘든 게 뭐야?” 기다리던 대답이 돌아왔어요.",
			crossing: "다리에 올라서니 우물도 지붕도 죄다 하얬어요. 소울이는 지도를 내려놓았어요. 눈이 다시 오기 전에 제일 필요한 한 곳부터 밝히기로 했지요.",
			echo: "소울이는 내일 할 일을 봉투 가득 쓰려다가 한 줄만 남겼어요. ‘해가 지면 불 켜기.’ 그러고는 따뜻할 때 차를 한 모금 마셨어요."
		},
		{
			words: /\b(creativ\w*|imagin\w*|ideas?|invent\w*|curios\w*|inspir\w*|experiment\w*|express\w*)\b/gi,
			label: "익숙한 물건에 새 쓰임 찾아주기",
			action: "fold",
			advice: "익숙한 재료나 방법을 조금 다르게 써 보세요. 떠오른 생각을 작게라도 시험해 보면 오래 미뤄 둔 일에 의외의 입구가 열릴 수 있어요.",
			attempt: "소울이는 봉투를 활짝 펴서 깃발처럼 흔들었어요. “이게 길표시야!” 흰 종이가 흰 눈 속에서 감쪽같이 사라졌어요.",
			choice: "빈 봉투에 바람이 쏙 들어가자 작은 집처럼 불룩해졌어요. 소울이는 종이 모서리를 만지작거리며 손님의 말을 들었어요.",
			crossing: "바람이 종이 등을 푹 눌렀어요. 불씨가 종이에 닿을 듯했지요. 두 귀퉁이를 접어 둥근 등 안에 바람이 머물 자리를 만들어 주기로 했어요.",
			echo: "소울이가 빈 봉투의 두 귀를 접자 손바닥만 한 종이배가 되었어요. 찻잔 받침 옆에 아주 작은 배가 정박했지요."
		},
		{
			words: /\b(courag\w*|chang\w*|challeng\w*|opportunit\w*|confiden\w*|risk\w*|explor\w*|uncertain\w*|new|bold)\b/gi,
			label: "낯선 길에 작은 첫발 내딛기",
			action: "cross",
			advice: "낯선 제안 앞에서는 끝까지 내다보려 애쓰기보다 지금 해볼 수 있는 한 걸음을 정해 보세요. 작게 시작하면 다음 결정을 내릴 단서가 생겨요.",
			attempt: "“저 다리는 깜깜하니까 내일 가자.” 소울이가 돌아섰어요. 눈이 더 쌓이면 내일은 첫 돌조차 찾기 어려울 텐데요.",
			choice: "“사실 나도 저 다리가 좀 무서워.” 소울이가 먼저 털어놓자 손님도 제 걱정을 살며시 꺼냈어요.",
			crossing: "첫 돌에 올라서니 다리 끝은 아직 어두웠어요. 소울이는 손님 곁에 등을 낮추었어요. 불빛을 한 뼘씩 옮기면 다음 돌이 나타날 거예요.",
			echo: "소울이는 장갑을 문 옆에 널어 두었어요. 다음에 낯선 문 두드리는 소리가 나도 금방 나가 볼 수 있도록요."
		}
	];
	const together = {
		label: "서로의 손을 빌려 길 밝히기",
		action: "share",
		advice: "혼자 정리하기 어려운 일은 도움을 주고받을 사람과 나눠 보세요. 서로 맡을 일을 하나씩 정하면 이번 달의 계획이 한결 가벼워질 수 있어요.",
		attempt: "소울이는 혼자 눈을 헤치며 길을 냈어요. 우물에 닿기도 전에 뒤쪽 길이 다시 하얗게 메워졌어요.",
		choice: "“우리 같이 생각해 볼까?” 소울이가 장갑 낀 손을 내밀자 손님도 한 걸음 다가왔어요.",
		crossing: "다리 위에서 불씨가 흔들렸어요. 한 사람은 바람을 막고 다른 친구는 손잡이를 잡아야 했어요.",
		echo: "소울이는 찻잔을 모으고 친구는 이불을 가져왔어요. 어느새 방 안에는 모두 함께 쉴 자리가 생겼지요."
	};
	const stageNames = [
		"page-01",
		"page-02",
		"page-03",
		"stages/well",
		"page-05",
		"stages/eaves",
		"stages/workbench",
		"stages/bridge",
		"stages/gate",
		"stages/tea"
	];
	const settings = [
		"책방",
		"눈 내린 마루",
		"눈길",
		"우물가",
		"감나무 길",
		"처마 밑",
		"한지 작업대",
		"돌다리",
		"대문",
		"찻방"
	];
	function buildBook(reading, sign, birthTime) {
		const sentences = reading.horoscope.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [reading.horoscope];
		const ranked = themes.map((theme) => ({
			theme,
			score: sentences.reduce((total, sentence, i) => total + [...sentence.matchAll(theme.words)].length * (i < 2 ? 3 : 1), 0)
		})).sort((a, b) => b.score - a.score);
		const chosen = ranked[0].score ? ranked[0].theme : together;
		const verdict = scoreMonthly(reading.horoscope);
		const evidence = ranked[0].score ? sentences.reduce((best, line) => [...line.matchAll(ranked[0].theme.words)].length > [...best.matchAll(ranked[0].theme.words)].length ? line : best, sentences[0]).trim() : sentences[0].trim();
		const month = Number(reading.date.slice(5, 7));
		const time = Number(birthTime.split(":")[0]);
		const ribbon = !birthTime ? "" : time < 6 ? "새벽빛을 닮은 옅은 보랏빛" : time < 12 ? "아침 햇살을 닮은 풀빛" : time < 18 ? "낮의 온기를 닮은 호박빛" : "저녁 하늘을 닮은 짙은 남빛";
		const guest = guests[sign[0]];
		const coverPlate = {
			aries: "well",
			taurus: "gate",
			gemini: "eaves",
			cancer: "well",
			leo: "well",
			virgo: "tea",
			libra: "gate",
			scorpio: "eaves",
			sagittarius: "well",
			capricorn: "gate",
			aquarius: "tea",
			pisces: "well"
		}[sign[0]];
		const greeting = sign[0] === "gemini" || sign[0] === "pisces" ? "우린" : "난";
		const base = "./public/";
		const chapters = [
			["빈칸 하나", `별빛 우체국에서는 달마다 답장 한 통을 책에 남겨요. 보랏빛 친구가 ${month}월 장을 펼쳤어요. 그때 문밖에서 ${guest.beat}! 소울이가 문을 열자 눈 밟는 소리만 멀어지고 봉투 하나가 남아 있었어요.`],
			["길이 끊긴 그림", `봉투에는 ${sign[1]} 도장이 찍혀 있었어요. 소울이가 ${ribbon ? ribbon + " 끈을 풀고" : "봉투를 열고"} 그림을 펼쳤어요. 돌다리와 지붕만 남은 하얀 집. 그 옆에 그려진 건 ${guest.clue}! “이걸 남긴 손님을 찾으면 되겠어.”`],
			[guest.beat, `${guest.beat}! 아까 문밖에서 들린 소리가 눈밭 저쪽에서 다시 났어요. 소울이는 남은 장갑 한 짝을 쑥 끼고 뛰어내렸어요. 친구도 등잔의 불씨를 작은 불통에 담아 뒤따랐어요.`],
			["우물가의 손님", `${guest.arrival} “반가워! ${greeting} ${guest.who}!” ${chosen.attempt}`],
			["하얗게 닫힌 길", "후두둑! 감나무에 얹혔던 눈이 쏟아졌어요. 우체국으로 돌아가는 길이 한꺼번에 지워졌어요. “이제 어느 쪽이지?” 보랏빛 친구가 가까운 처마를 가리켰어요. “저기서 눈부터 털자.”"],
			["편지에 못 쓴 말", `${chosen.choice} “${guest.wish}” 그제야 소울이는 그림 속 하얀 집이 어디인지 알았어요.`],
			["봉투를 펴면", "소울이는 답장을 쓸 봉투의 솔기를 살살 뜯었어요. “멀리서도 읽을 수 있는 답장을 만들자.” 친구가 버들가지를 둥글게 휘고 소울이가 한지를 둘렀어요. 불씨 하나를 옮기자 손안에 조그만 달이 켜졌어요."],
			["다리 한가운데", chosen.crossing],
			["저기, 보여요!", `친구가 대문 고리에 등을 걸었어요. 손님은 자기 길로 되돌아가서 돌아보았어요. 눈발 사이로 노란 점 하나가 깜박였어요. 잠시 뒤 ${guest.beat}! 이번에는 문 안에서 소울이가 대답했어요. “어서 와. 잘 찾아왔네!” ${guest.home}`],
			["불빛이 찍힌 자리", `${chosen.echo} 친구는 책의 빈칸에 조그만 노란 동그라미를 찍었어요. ${month}월의 답장은 밤새 대문에서 반짝였답니다.`]
		];
		return {
			label: chosen.label,
			action: chosen.action,
			guest,
			sign: sign[0],
			verdict: {
				...verdict,
				evidence,
				advice: chosen.advice,
				heading: month + "월 " + sign[1] + " 총평"
			},
			puppet: base + "guests/" + sign[0] + ".webp",
			cover: base + "stages/" + coverPlate + ".webp",
			pages: chapters.map(([title, body], index) => ({
				title,
				body,
				image: base + stageNames[index] + ".webp",
				alt: settings[index] + "에 등장한 " + guest.who
			}))
		};
	}
	// src/fortune-reading.ts
	const monthlyEndpoint = "https://freehoroscopeapi.com/api/v1/get-horoscope/monthly";
	const seoulDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });
	const currentMonth = () => seoulDate.format(/* @__PURE__ */ new Date()).slice(0, 7);
	function sourceURL(sign) {
		return monthlyEndpoint + "?sign=" + sign[0];
	}
	async function fetchMonthly(sign, signal) {
		const response = await fetch(sourceURL(sign), {
			cache: "no-store",
			signal: AbortSignal.any([signal, AbortSignal.timeout(12e3)])
		});
		if (!response.ok) throw new Error("Reading unavailable");
		const { data } = await response.json();
		if (typeof data?.sign !== "string" || data.sign.toLowerCase() !== sign[0] || data.period !== "monthly" || data.date !== currentMonth() || typeof data.horoscope !== "string" || !data.horoscope.trim()) throw new Error("Unexpected reading");
		return data;
	}
	function signFromSource(value) {
		let sign;
		try {
			if (value.trimStart().startsWith("{")) {
				const { data } = JSON.parse(value);
				if (data?.period === "monthly" && data.date === currentMonth() && typeof data.horoscope === "string") sign = data.sign;
			} else {
				const url = new URL(value.trim(), monthlyEndpoint);
				if (url.origin + url.pathname === "https://freehoroscopeapi.com/api/v1/get-horoscope/monthly") sign = url.searchParams.get("sign");
			}
		} catch {
			return;
		}
		return typeof sign === "string" ? signs.find((item) => item[0] === sign.toLowerCase()) : void 0;
	}
	// src/fortune-storybook.ts
	function createFortuneStorybookExample(panel) {
		panel.innerHTML = `<main class="fortune-storybook">
    <div class="fortune-intake">
      <section class="fortune-invitation">
        <p class="fortune-brand">별빛 우체국</p>
        <h1>이번 달 운세,<br>나만의 그림책</h1>
        <p class="fortune-intro">이번 달, 어떤 손님이 소울이를 찾아올까요? 생일을 입력하고 이번 달 운세를 골라 그림책을 펼쳐요.</p>
        <form id="fortune-form">
          <fieldset>
            <label>생년월일<input type="date" name="birthday" autocomplete="bday" required></label>
            <div class="fortune-form-row">
              <label>태어난 시간 <small>선택</small><input type="time" name="birthTime"></label>
              <label>성별 <small>선택</small>
                <select name="gender" autocomplete="sex">
                  <option value="">선택 안 함</option>
                  <option>여성</option><option>남성</option><option>논바이너리</option><option>기타</option>
                </select>
              </label>
            </div>
            <button type="submit" class="fortune-primary">이번 달 운세 조회</button>
          </fieldset>
        </form>
        <p class="fortune-note">양력 생일로 별자리 운세를 가져와요. 태어난 시간은 이야기의 한 장면에 반영됩니다. 성별은 운세에 영향을 주지 않아요.</p>
      </section>
      <section class="fortune-invitation fortune-picker" aria-labelledby="fortune-picker-title" hidden>
        <p class="fortune-brand">별빛 우체국</p>
        <h2 id="fortune-picker-title">책에 담을 운세 고르기</h2>
        <label>운세를 볼 별자리
          <select class="fortune-sign">${signs.map(([id, label, symbol]) => `<option value="${id}">${symbol} ${label}</option>`).join("")}</select>
        </label>
        <div class="fortune-loading" hidden><progress aria-label="운세 조회 중"></progress></div>
        <p id="fortune-status" role="status" aria-live="polite"></p>
        <div class="fortune-preview" hidden>
          <h3></h3><p class="fortune-preview-theme"></p>
          <details><summary>선택할 운세 원문</summary><blockquote lang="en"></blockquote></details>
        </div>
        <div class="fortune-pick-actions">
          <button type="button" class="fortune-primary fortune-confirm" disabled>이 운세로 책 열기</button>
          <button type="button" class="fortune-retry" hidden>다시 조회</button>
          <button type="button" class="fortune-back">입력 수정</button>
        </div>
        <details class="fortune-import">
          <summary>제공 사이트에서 직접 고르기</summary>
          <p>새 창에서 별자리를 고르고 Send를 누르세요. 결과의 Copy로 원문을 복사해 여기에 붙여넣으면 같은 별자리의 월간 운세를 불러와요.</p>
          <a href="https://freehoroscopeapi.com/explorer?endpoint=monthly" target="_blank" rel="noopener noreferrer">FreeHoroscopeAPI 열기 ↗</a>
          <label>원문 JSON 또는 요청 주소<textarea rows="2" class="fortune-source-input" spellcheck="false"></textarea></label>
          <button type="button" class="fortune-import-button">선택한 운세 가져오기</button>
          <p class="fortune-import-status" role="status"></p>
        </details>
      </section>
      <div class="fortune-intake-art" aria-hidden="true"></div>
    </div>

    <section class="fortune-reading" aria-label="나의 운세 동화책" hidden>
      <div class="fortune-book-toolbar">
        <p id="fortune-reading-date"></p>
        <button type="button" class="fortune-edit">입력 수정</button>
      </div>
      <div class="fortune-book-stage" aria-label="책장 영역" tabindex="0">
        <button type="button" class="fortune-cover" aria-label="동화책 펼치기">
          <span class="fortune-cover-copy">
            <span class="fortune-cover-brand">별빛 우체국</span>
            <span class="fortune-cover-title"></span>
          </span>
          <span class="fortune-cover-art"></span>
          <span class="fortune-cover-action">책 펼치기</span>
        </button>
        <div class="fortune-spread" hidden></div>
      </div>
      <nav class="fortune-book-nav" aria-label="책장 넘기기" hidden>
        <button type="button" class="fortune-previous">이전 장</button>
        <output id="fortune-progress" aria-live="polite"></output>
        <button type="button" class="fortune-next">다음 장</button>
      </nav>
      <details class="fortune-details">
        <summary>이번 달 운세 원문</summary>
        <p class="fortune-theme"></p>
        <blockquote class="fortune-original" lang="en"></blockquote>
        <a class="fortune-source-link" target="_blank" rel="noopener noreferrer">선택한 월간 운세 응답 보기 ↗</a> · <a href="https://freehoroscopeapi.com" target="_blank" rel="noopener noreferrer">Powered by FreeHoroscopeAPI</a>
      </details>
    </section>
  </main>`;
		const get = (selector) => panel.querySelector(selector);
		const intake = get(".fortune-intake");
		const form = get("#fortune-form");
		const birthday = get("input[name=birthday]");
		const birthTime = get("input[name=birthTime]");
		const invitation = get(".fortune-invitation");
		const picker = get(".fortune-picker");
		const signSelect = get(".fortune-sign");
		const confirm = get(".fortune-confirm");
		const retry = get(".fortune-retry");
		const preview = get(".fortune-preview");
		const sourceInput = get(".fortune-source-input");
		const loading = get(".fortune-loading");
		const status = get("#fortune-status");
		const readingSection = get(".fortune-reading");
		const stage = get(".fortune-book-stage");
		const cover = get(".fortune-cover");
		const spread = get(".fortune-spread");
		const navigation = get(".fortune-book-nav");
		const previous = get(".fortune-previous");
		const next = get(".fortune-next");
		const details = get(".fortune-details");
		const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
		const singlePage = matchMedia("(max-width: 600px)");
		let selection;
		let request;
		let completed = /* @__PURE__ */ new Set();
		let book;
		let page = -1;
		let turn;
		let gesture;
		let draggedCover = false;
		function makePage(index) {
			if (index === book.pages.length) {
				const scene = illustrate(book, book.pages.length - 1);
				const copy = document.createElement("article");
				copy.className = "fortune-page-copy fortune-verdict";
				copy.innerHTML = `<h2></h2><p class="fortune-score"></p><strong class="fortune-verdict-theme"></strong>
        <p class="fortune-verdict-text"></p><details class="fortune-evidence"><summary>풀이에 담은 원문 한 줄</summary><blockquote lang="en"></blockquote></details><details class="fortune-calculation"><summary>별빛 점수 계산법</summary><p></p></details>`;
				const { score, opportunities, cautions, outlook, advice, heading } = book.verdict;
				copy.querySelector("h2").textContent = heading;
				copy.querySelector(".fortune-score").textContent = `별빛 점수 ${score} / 100점`;
				copy.querySelector("strong").textContent = book.label;
				copy.querySelector(".fortune-verdict-text").textContent = outlook + " " + advice;
				copy.querySelector("blockquote").textContent = book.verdict.evidence;
				copy.querySelector(".fortune-calculation p").textContent = `선택한 원문에서 기회·성장을 나타내는 문장은 ${opportunities}개, 부담·주의를 나타내는 문장은 ${cautions}개로 읽었어요. 별빛 우체국은 양쪽에 중립 1표씩을 더한 뒤 기회 쪽 비율을 100점으로 환산해 반올림해요. 두 신호가 함께 있으면 양쪽에 한 번씩 셉니다. 이 점수는 동화책의 자체 해석이에요.`;
				return [scene.host, copy];
			}
			const { title: heading, body } = book.pages[index];
			const scene = illustrate(book, index);
			const copy = document.createElement("article");
			copy.className = "fortune-page-copy";
			const chapter = document.createElement("h2");
			chapter.textContent = heading;
			const paragraph = document.createElement("p");
			paragraph.textContent = body;
			copy.append(chapter, paragraph);
			if (index === 3 || index === 7) copy.append(sceneActivity(book, index, scene, completed));
			return [scene.host, copy];
		}
		async function prepareImage(image) {
			await image.decode().catch(() => {});
		}
		function showNumber(index) {
			page = index;
			const actor = spread.querySelector(".fortune-puppet");
			if (actor && index === 3) greet(actor, book);
			const ending = index === book.pages.length;
			get("#fortune-progress").textContent = ending ? "이달의 총평" : `${index + 1} / ${book.pages.length}장`;
			next.textContent = index === book.pages.length - 1 ? "이번 달 총평 보기" : "다음 장";
			next.hidden = ending;
			previous.disabled = index === 0;
			next.disabled = ending;
			const following = book.pages[index + 1];
			if (following) new Image().src = following.image;
		}
		function lift(direction) {
			const dest = page + direction;
			if (turn || dest < 0 || dest > book.pages.length) return false;
			const content = makePage(dest);
			if (page < 0) {
				spread.replaceChildren(...content);
				const paper = openCover(stage, cover, spread, singlePage.matches);
				turn = {
					paper,
					progress: 0
				};
				paper.draw(0);
			} else {
				stage.dataset.turning = "page";
				turn = {
					paper: foldPaper(stage, spread, content, direction, singlePage.matches),
					progress: 0
				};
			}
			return true;
		}
		function finish(commit, direction) {
			if (!turn) return;
			cancelAnimationFrame(turn.frame ?? 0);
			const opening = page < 0;
			turn.paper.finish(commit);
			turn = void 0;
			delete stage.dataset.turning;
			if (!commit) return;
			if (opening) {
				navigation.hidden = false;
				stage.focus({ preventScroll: true });
			}
			const focused = document.activeElement;
			showNumber(page + direction);
			if (focused === next && next.disabled || focused === previous && previous.disabled) stage.focus({ preventScroll: true });
		}
		singlePage.addEventListener("change", () => {
			gesture = void 0;
			finish(false, 0);
		});
		function settle(commit, direction, velocity = 0) {
			if (!turn || turn.frame !== void 0) return;
			const moving = turn;
			const start = moving.progress;
			const end = commit ? 1 : 0;
			if (reducedMotion.matches || Math.abs(end - start) < .003) return finish(commit, direction);
			const duration = 120 + (page < 0 ? 510 : 430) * Math.abs(end - start);
			const slope = Math.max(0, Math.min(3, velocity * duration / (end - start)));
			const since = performance.now();
			function step(now) {
				if (turn !== moving) return;
				const t = Math.min(1, (now - since) / duration);
				const ease = t * t * (3 - 2 * t) + slope * t * (1 - t) ** 2;
				moving.progress = start + (end - start) * ease;
				moving.paper.draw(moving.progress);
				if (t < 1) moving.frame = requestAnimationFrame(step);
				else finish(commit, direction);
			}
			moving.frame = requestAnimationFrame(step);
		}
		function turnPage(direction) {
			if (lift(direction)) settle(true, direction);
		}
		cover.addEventListener("click", (event) => {
			if (!draggedCover || event.detail === 0) turnPage(1);
			draggedCover = false;
		});
		previous.addEventListener("click", () => void turnPage(-1));
		next.addEventListener("click", () => void turnPage(1));
		function showIntake() {
			request?.abort();
			request = void 0;
			selection = void 0;
			readingSection.hidden = true;
			picker.hidden = true;
			intake.hidden = false;
			invitation.hidden = false;
			panel.scrollTop = 0;
		}
		function edit() {
			if (turn) return;
			showIntake();
			birthday.focus({ preventScroll: true });
		}
		get(".fortune-edit").addEventListener("click", edit);
		get(".fortune-back").addEventListener("click", edit);
		readingSection.addEventListener("keydown", (event) => {
			if (event.target instanceof HTMLInputElement || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
				event.preventDefault();
				turnPage(event.key === "ArrowRight" ? 1 : -1);
			}
		});
		stage.addEventListener("pointerdown", (event) => {
			if (event.target instanceof Element && event.target.closest(".fortune-activity")) return;
			if (!event.isPrimary || event.button !== 0 || turn || page < 0 && !cover.contains(event.target)) return;
			draggedCover = false;
			gesture = {
				id: event.pointerId,
				x: event.clientX,
				y: event.clientY,
				direction: 0,
				span: page < 0 ? cover.offsetWidth : stage.clientWidth,
				started: event.timeStamp,
				lastMove: event.timeStamp,
				velocity: 0
			};
		});
		stage.addEventListener("pointermove", (event) => {
			if (!gesture || gesture.id !== event.pointerId) return;
			const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
			if (!gesture.direction) {
				if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
				const dir = dx < 0 ? 1 : -1;
				if (Math.abs(dy) > Math.abs(dx) || !lift(dir)) {
					gesture = void 0;
					return;
				}
				gesture.direction = dir;
				draggedCover = page < 0;
				stage.setPointerCapture(event.pointerId);
			}
			if (turn) {
				const travel = Math.min(1, Math.max(0, -gesture.direction * dx / gesture.span));
				const before = turn.progress;
				const portrait = singlePage.matches;
				if (portrait && gesture.direction < 0) turn.progress = 1 - Math.acos(travel) * 2 / Math.PI;
				else if (portrait) turn.progress = Math.acos(1 - travel) * 2 / Math.PI;
				else turn.progress = Math.acos(1 - 2 * travel) / Math.PI;
				gesture.velocity = (turn.progress - before) / Math.max(1, event.timeStamp - gesture.lastMove);
				gesture.lastMove = event.timeStamp;
				if (!reducedMotion.matches) turn.paper.draw(turn.progress);
			}
		});
		stage.addEventListener("pointerup", (event) => {
			if (!gesture || gesture.id !== event.pointerId) return;
			const { direction, x, started, span, velocity, lastMove } = gesture;
			gesture = void 0;
			if (!direction) return;
			const distance = (x - event.clientX) * direction;
			const flick = distance >= 38 && distance / Math.max(1, event.timeStamp - started) > .38;
			settle(distance >= span * .22 || flick, direction, event.timeStamp - lastMove < 75 ? velocity : 0);
		});
		function cancelDrag() {
			if (gesture?.direction) settle(false, gesture.direction);
			gesture = void 0;
		}
		stage.addEventListener("pointercancel", cancelDrag);
		stage.addEventListener("lostpointercapture", (event) => {
			if (event.target === stage) cancelDrag();
		});
		stage.addEventListener("pointerleave", () => {
			if (!gesture?.direction) gesture = void 0;
		});
		async function lookup(sign) {
			request?.abort();
			const controller = new AbortController();
			request = controller;
			selection = void 0;
			signSelect.value = sign[0];
			confirm.disabled = true;
			retry.hidden = true;
			preview.hidden = true;
			loading.hidden = false;
			status.textContent = `${sign[1]}의 이번 달 운세를 조회하고 있어요.`;
			try {
				const reading = await fetchMonthly(sign, controller.signal);
				if (controller.signal.aborted) return;
				const candidate = buildBook(reading, sign, birthTime.value);
				selection = {
					sign,
					reading,
					book: candidate
				};
				preview.querySelector("h3").textContent = candidate.verdict.heading.replace(" 총평", " 운세");
				get(".fortune-preview-theme").textContent = candidate.label;
				preview.querySelector("blockquote").textContent = reading.horoscope;
				preview.querySelector("details").open = false;
				preview.hidden = false;
				confirm.disabled = false;
				status.textContent = "";
			} catch {
				if (controller.signal.aborted) return;
				status.textContent = "이번 달 운세를 불러오지 못했어요. 잠시 뒤 다시 조회해 주세요.";
				retry.hidden = false;
			} finally {
				if (request === controller) {
					request = void 0;
					loading.hidden = true;
				}
			}
		}
		const selectedSign = () => signs[signSelect.selectedIndex];
		signSelect.addEventListener("change", () => void lookup(selectedSign()));
		retry.addEventListener("click", () => void lookup(selectedSign()));
		get(".fortune-import-button").addEventListener("click", () => {
			const sign = signFromSource(sourceInput.value);
			const message = get(".fortune-import-status");
			if (!sign) {
				message.textContent = "이번 달 월간 운세의 응답 JSON이나 별자리가 들어 있는 요청 주소를 붙여넣어 주세요.";
				sourceInput.focus();
				return;
			}
			message.textContent = "";
			sourceInput.value = "";
			get(".fortune-import").open = false;
			signSelect.focus();
			lookup(sign);
		});
		birthday.max = seoulDate.format(/* @__PURE__ */ new Date());
		form.addEventListener("submit", (event) => {
			event.preventDefault();
			if (!form.reportValidity()) return;
			invitation.hidden = true;
			picker.hidden = false;
			sourceInput.value = "";
			get(".fortune-import-status").textContent = "";
			get(".fortune-import").open = false;
			signSelect.focus();
			lookup(signFromBirthday(birthday.value));
		});
		confirm.addEventListener("click", async () => {
			const chosen = selection;
			if (!chosen || confirm.disabled) return;
			const { reading, sign } = chosen;
			if (reading.date !== currentMonth()) return void lookup(sign);
			confirm.disabled = true;
			book = chosen.book;
			const art = illustrate(book, -1);
			const firstPlate = new Image();
			firstPlate.src = book.pages[0].image;
			await Promise.all([
				art.plate,
				art.actor,
				firstPlate
			].map(prepareImage));
			if (selection !== chosen) return;
			completed = /* @__PURE__ */ new Set();
			get(".fortune-cover-art").replaceChildren(art.host);
			get(".fortune-cover-title").textContent = book.guest.title;
			get(".fortune-cover-brand").textContent = sign[1] + " · 별빛 우체국";
			page = -1;
			spread.hidden = true;
			navigation.hidden = true;
			cover.hidden = false;
			details.open = false;
			get("#fortune-reading-date").textContent = `${reading.date.slice(0, 4)}년 ${Number(reading.date.slice(5))}월 · ${sign[2]} ${sign[1]}`;
			get(".fortune-theme").textContent = `이야기에 담은 주제 · ${book.label}`;
			get(".fortune-original").textContent = reading.horoscope;
			get(".fortune-source-link").href = sourceURL(sign);
			intake.hidden = true;
			readingSection.hidden = false;
			panel.scrollTop = 0;
			cover.focus({ preventScroll: true });
		});
		return { setActive(active) {
			if (!active) {
				gesture = void 0;
				finish(false, 0);
				showIntake();
			}
		} };
	}
	createFortuneStorybookExample(document.getElementById("panel-fortune-storybook")).setActive(true);
})();
