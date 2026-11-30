---
status: approved
---

# Design brief: Walk Guide (default name)

## The one spatial moment
혼자 길을 걷고 있을 때, Lens가 지금 어느 길에 있는지 대략 파악하고 원하는 길에 맞게 가고 있는지 알려준다. 방향과 거리는 진동 패턴으로 전달해 청각 부하를 줄이고, 소리는 보조로만 쓴다. 맞는 길이면 약한 진동이 가끔 한 번 울린다. 길에서 벗어나면 되돌아갈 방향을 진동 횟수로 알려준다. 앞에 장애물이나 위험 요소가 가까워지면 방향은 진동 횟수로, 거리는 진동 세기와 반복 속도로 알려준다. 사용자가 바라보는 쪽에 장애물이 있으면 상태 카드에 거리가 나타난다.

## Why it belongs on glasses
- Uses: 소리가 실제 방향에 놓인다 (draws in the world). 손과 눈을 자유롭게 둔 채 걸을 수 있다 (leaves your body free). 사용자가 바라보는 방향이 곧 입력이 된다 (shares your view). (default)
- Why it's better than the phone or laptop version: 휴대폰은 화면을 봐야 해서 걷는 동안 눈과 손이 묶인다. 안경은 바라보는 방향을 입력으로 쓰고, 방향과 거리는 진동으로 전달하므로 화면도 소리도 계속 신경 쓰지 않아도 된다. (default)
- 진동은 안경이 아니라 페어링된 휴대폰(Mobile Controller)이 낸다. 안경에는 진동 모터가 없어서 `MotionController.invokeHaptic`으로 휴대폰에 요청한다. 휴대폰을 주머니나 손에 둔다고 가정한다. (default)

## Product or overlay
- Type: overlay. It responds to the real road and the real obstacles in front of the user.
- What the real version would sense: 현재 위치와 걷고 있는 길, 목적지 방향, 카메라 영상으로 본 장애물과 위험 요소, 사용자가 바라보는 방향. (default)
- Stand-in for the preview:
  - 실제 길: "길 확인" 버튼을 누르면 정해 둔 길 이름이 나타난다 (하드코딩 값). 가상 경로(바닥 선)를 사용한다. (default)
  - 장애물과 위험 요소: 경로 위에 가상 오브젝트(박스, 구멍 표시 등)를 둔다. 카메라로 실제 장애물을 인식하는 대신, 가상 오브젝트와의 거리로 "인식"한 것으로 본다. (default)
  - 시선 공유: 프리뷰의 시점(오른쪽 드래그 또는 Shift 누른 채 이동)을 사용자의 시선으로 본다. (default)
  - 진동: 프리뷰에는 휴대폰 컨트롤러가 없어서 실제 진동은 나가지 않는다. 대신 어떤 진동 패턴을 내보내는지 상태 카드에 "진동: …" 한 줄로 표시한다. 이 줄이 프리뷰용 흉내이며 기기에서는 진동이 실제로 나간다. (default)
  - 인식 이후의 진동 패턴, 소리, 거리 표시, 방향 안내는 실제 동작으로 만든다.

## Where things live
- Where the user is looking during the main task: 발 앞 길과 정면. (default)
- Status card: 사용자 앞 약 100 cm, 눈높이보다 조금 아래. 안내 중에는 "맞는 길 / 벗어남", 현재 길 이름(길 확인 후), 시선 방향 장애물, 진동·스캔 줄(프리뷰용 흉내), 알림 방식(바꾼 뒤)을 줄 단위로 보여준다. 4줄까지 늘어도 겹치지 않는 것을 확인했다. (default)
- Demo notice: 상태 카드 위에 "데모용입니다. 실제 보행 안내에 사용하지 마세요."가 항상 보인다.
- Buttons: 시작/멈춤과 길 확인은 위쪽 좌우, 알림 방식은 그 아래 중앙. 사용자 앞 약 60 cm. (default)
- Sound direction: 남겨 둔 소리(벗어남, 장애물, 도착)는 되돌아갈 방향·장애물 방향·목적지에서 들리도록 공간 음향으로 위치를 준다. (default)
- Start/stop and "길 확인" buttons: 팔을 낮게 둔 채 누를 수 있는 위치, 사용자 앞 약 60 cm. (default)

## Hands and input
- Pinch: "안내 시작 / 멈춤" 큰 버튼 1개. (default)
- Pinch: "길 확인" 큰 버튼 1개 (프리뷰용 흉내). (default)
- Pinch: "알림 방식" 큰 버튼 1개. 누를 때마다 둘 다 → 진동만 → 소리만 → 둘 다 순으로 바뀌고 상태 카드에 "알림: …"이 표시된다. 기본은 둘 다다. (default)
- 휴대폰 터치(시각에 의존하지 않는 입력, default): 휴대폰 화면 아무 곳이나 짧게 탭하면 안내 시작/멈춤, 0.8초 이상 길게 누르면 알림 방식 전환. 멈춤은 약한 진동 1회, 알림 방식 전환은 모드 번호만큼(둘 다 1, 진동만 2, 소리만 3회) 진동으로 확인해 준다. 허공의 버튼을 찾을 필요가 없다.
- 팔 가리키기 탐색(default): 팔을 앞으로 30 cm 이상 뻗으면 머리에서 검지 끝으로 향하는 수평 방향을 "팔이 가리키는 방향"으로 읽는다. 지팡이를 휘두르듯 팔을 좌우로 움직여 방향을 확인한다.
  - 가리킨 방향 ±15° 안에 300 cm 이내 장애물이 있으면 거리별로 진동한다. 100 cm 이내 강(0.25초 간격), 200 cm 이내 중(0.4초), 300 cm 이내 약(0.6초).
  - 장애물이 없고 가리킨 방향이 경로 진행 방향(현재 위치에서 경로 150 cm 앞)과 ±15° 안에서 맞으면 성공 패턴 진동 1회를 1초마다 낸다. "이쪽으로 가면 된다"는 신호다.
  - 그 밖의 방향은 무음이다(청각·촉각 부하를 줄임). 50 cm 이내 장애물의 긴급 경고는 탐색보다 우선한다.
  - 소리만 모드에서는 같은 정보를 소리로 낸다(장애물 소리, 경로 방향 맞춤 시 맞는 길 신호음).
  - 상태 카드에는 "스캔: 장애물 약 N m (강/중/약)", "스캔: 길 방향 (확인 진동)", "스캔: 없음"이 표시된다(프리뷰용 흉내).
  - 진동만: 소리를 모두 끈다. 소리만: 진동을 모두 끄고, 맞는 길 신호음을 3초마다 다시 켠다(휴대폰 없는 사용자도 맞는 길을 확인할 수 있게).
- 시선 공유는 손 입력 없이 바라보는 것만으로 동작한다. (default)
- Targets are big and highlight when aimed at.
- Voice: none.

## When things show
- Status card: 안내 중에는 현재 상태를 보여준다. 안내를 멈추면 상태 줄은 사라지고 길 확인과 알림 방식 줄만 남는다. "도착했습니다"는 다음 동작까지 남는다.
- 진동 패턴(주 채널, 모두 default):
  - 방향은 펄스 횟수로 구분한다. 앞 1회, 왼쪽 2회, 오른쪽 3회. 앞은 진행 방향 기준 ±30° 이내다.
  - 우선순위는 장애물 > 길 이탈 > 맞는 길이다. 우선순위가 바뀌면 진행 중이던 패턴을 끊고 새 패턴을 바로 낸다.
  - 장애물(150 cm 이내): 거리로 세기와 반복 간격이 정해진다. 50 cm 이내 강(VibrationHigh, 0.7초 간격), 100 cm 이내 중(VibrationMedium, 1.0초), 150 cm 이내 약(VibrationLow, 1.5초). 방향은 위 횟수 규칙을 따른다.
  - 길 이탈: 되돌아갈 길이 있는 쪽을 위 횟수 규칙으로 알린다. 약한 Tick 펄스이며 150 cm 넘게 벗어나면 1.2초, 그 이하는 2.0초 간격이다.
  - 맞는 길: Select 펄스 1회를 3초마다 낸다.
  - 도착: Success 패턴 1회.
  - 시선 밖 장애물도 진동으로 알린다.
  - 휴대폰 진동 연결이 없을 때의 자동 대체: 알림 방식이 "둘 다"인데 휴대폰 컨트롤러를 쓸 수 없으면 소리 우선 동작으로 바뀐다. 맞는 길 신호음을 3초마다 내고, 장애물 경고음은 150 cm까지 넓히고, 팔 탐색 결과도 소리로 낸다. 상태 카드에 "진동 없음: 소리로 대체"가 표시된다. 휴대폰이 중간에 끊겨도 같은 규칙이 적용된다. 이전에는 휴대폰이 없으면 맞는 길 신호가 아예 없었다.
- 소리(보조 채널, 청각 부하를 줄이도록 최소화):
  - 맞는 길 소리는 없앤다. 조용하면 맞는 길이다.
  - 벗어남 소리: 길에서 벗어난 동안 1.2초 간격으로 되돌아갈 방향에서 들린다. (기존 0.35초에서 늦춤)
  - 장애물 경고음: 100 cm 이내로 가까워졌을 때만 울린다. 소리는 장애물 방향에서 들린다. (150 cm에서 100 cm로 줄임)
  - 도착 소리: 목적지에 도착하면 짧게 올라가는 소리 한 번, 그리고 안내가 멈춘다.
- 사용자가 장애물을 바라보면 상태 카드에 "앞에 장애물: 약 N m" 한 줄이 나타난다. (default)
- If something needs attention out of view: 진동 (시선 밖 장애물은 진동 횟수로 방향을 알린다). (default)

## Done criteria
Each one can be checked in Lens Studio's preview.
1. "안내 시작" 버튼을 클릭(pinch)하면 상태 카드가 나타나고 "진동: 맞는 길 (1회·약)"이 표시된다. 맞는 길 소리는 나지 않는다.
2. WASD로 가상 경로에서 벗어나 걸으면, 되돌아갈 방향에서 벗어남 소리가 들리고 상태 카드에 "진동: 길은 오른쪽 (3회)" 또는 "왼쪽 (2회)"가 표시된다.
3. 다시 가상 경로 위로 돌아오면 벗어남 소리가 멈추고 "진동: 맞는 길"로 돌아간다.
4. 가상 장애물이 앞 40 cm면 "진동: 장애물 앞 (1회·강)", 왼쪽 80 cm면 "장애물 왼쪽 (2회·중)", 오른쪽 130 cm면 "장애물 오른쪽 (3회·약)"이 표시된다. 100 cm 이내에서만 장애물 경고음이 울린다.
5. 프리뷰 시점을 장애물 쪽으로 돌리면 상태 카드에 "앞에 장애물: 약 N m"가 나타나고, 다른 쪽으로 돌리면 사라진다.
6. 목적지에 도착하면 도착 소리가 한 번 울리고 안내가 멈춘다.
7. "길 확인" 버튼을 누르면 상태 카드에 현재 길 이름(가상)이 나타난다.
8. "안내 멈춤"을 누르면 상태 카드와 모든 소리와 진동 예약이 멈춘다.
9. (기기에서만 확인 가능) 휴대폰이 연결되어 있으면 위 패턴이 실제로 진동으로 나간다. 프리뷰에서는 확인할 수 없다.
10. "알림 방식" 버튼으로 모드를 바꾸면 상태 카드에 "알림: 진동만 / 소리만 / 둘 다"가 표시된다. 진동만이면 소리가 나지 않고, 소리만이면 "진동:" 줄이 없고 맞는 길 신호음과 장애물 경고음이 난다.
11. 손을 정면으로 뻗고 정면 150 cm에 가상 장애물이 있으면 "스캔: 장애물 약 1.5 m (중)"이 표시된다. 장애물이 정면에서 20° 옆에 있으면 손이 정면일 때는 "스캔: 길 방향", 손을 그쪽으로 움직이면 "스캔: 장애물"로 바뀐다. 손을 내리면 스캔 줄이 사라진다.
12. (기기에서만 확인 가능) 휴대폰 탭, 길게 누르기와 팔 탐색 진동이 실제로 동작한다.
13. 휴대폰 진동 연결이 없으면(프리뷰 포함) 알림 방식 "둘 다"에서 맞는 길 신호음이 소리로 나가고 상태 카드에 "진동 없음: 소리로 대체"가 표시된다. "진동만"으로 바꾸면 이 표시가 사라진다.

## Out of scope
- 카메라 영상으로 실제 장애물을 인식하는 것 (프리뷰에서 확인 불가. 가상 오브젝트로 흉내)
- 실제 위치 기반 경로와 실제 길 인식 (프리뷰에서 불가. 흉내로만 표현)
- 실내 길 안내
- 음성 명령
- 사람 인식, 얼굴 인식, 사람 기록, 추적 (default)
- 여러 목적지 저장, 이전 경로 기억
- 장애물과 위험 요소의 종류 구분 (default: 같은 경고음으로 처리)
- 안경 자체 진동, 진동 세기의 연속 제어, 안경 없이 휴대폰만 쓰는 모드 (default)

## Risks and open questions
- 안전: 이 Lens는 실제 보행을 돕는 안전 도구가 아니라 데모용이다. 실제 길에서 사용하지 않는다는 문구를 Lens 안과 문서에 명시한다. (default)
- 학습자가 정한 것: 장애물 인식과 카메라 시선 공유를 이번 버전에 포함한다. 프리뷰에서는 가상 오브젝트와 프리뷰 시점으로 흉내 낸다.
- Feel unproven: 실제 카메라로 장애물을 얼마나 정확히 인식하는지, 실외 소음 속에서 소리가 들리는지, 공간 음향의 방향 감각이 맞는지는 실제 기기에서만 확인할 수 있다.
- Scope 위험: 기능이 한 번에 늘었다. 빌드는 흐름(시작, 맞는 길, 벗어남, 도착)을 먼저 완성하고, 장애물을 그다음에 추가한다.
- 소리 값(간격, 높이, 음색)과 거리 값(150 cm, 상태 카드 위치)은 기본값이며 조정할 수 있다.
- 진동(설계 변경, 학습자 지시): 방향과 거리를 진동으로 전달해 청각 부하를 줄이는 방향으로 바꿨다. 이 부분의 한계는 다음과 같다.
  - 프리뷰에서는 진동이 나가지 않는다. 프리뷰 로그에서 컨트롤러 객체는 생성되지만 `controller available = false`였다. 그래서 완료 기준 9번은 프리뷰로 확인할 수 없고, 테스트는 "어떤 패턴을 내보내기로 결정했는지"(상태 카드의 진동 줄)만 검증한다.
  - 진동은 페어링된 휴대폰에서 난다. 안경 자체에는 진동이 없고, 휴대폰이 없으면 진동 안내는 동작하지 않는다.
  - 진동 API는 프리셋(Tick, Select, Success, Error, VibrationLow/Medium/High)과 지속 시간만 고를 수 있다. 세기를 연속으로 바꿀 수 없어서 거리는 3단계 세기와 반복 간격으로 근사한다.
  - 횟수 규칙(1·2·3회)이 걷는 중에 구분되는지, 펄스 간격 0.18초가 휴대폰에서 분리되어 느껴지는지는 실제로 느껴 봐야 안다. feel unproven.
  - 소리를 줄이면 휴대폰이 없는 사용자가 맞는 길 신호를 받지 못하는 문제는 "알림 방식" 버튼으로 해결했다. 소리만 모드에서는 맞는 길 신호음이 다시 켜진다. 다만 모드를 바꾸려면 버튼을 눌러야 하므로, 시각장애인이 직접 바꾸기 어렵다는 점은 남아 있다. 음성이나 휴대폰 쪽 설정으로 바꾸는 방법은 이번 범위 밖이다.
  - 팔 탐색의 한계: 안경의 손 추적은 안경 카메라 시야 안에서만 되므로 팔을 시야 밖으로 크게 벌리면 추적이 끊긴다. 지팡이처럼 넓게 휘두르는 동작에는 시야가 좁을 수 있다. 휴대폰 방향 센서를 쓰면 이 제한이 없지만 휴대폰의 가리키는 축 정의를 확인하지 못해 이번에는 넣지 않았다.
  - 팔 탐색 검증 범위: 프리뷰의 시뮬레이션 손은 옆으로 약 12°까지만 움직인다. 그래서 각도 판정은 순수 함수 단위 테스트로 검증하고, 손 입력은 "정면과 약간 옆" 변화만 시뮬레이션으로 확인했다. 팔을 넓게 휘두르는 실제 동작과 추적 끊김은 검증하지 못했다.
  - 휴대폰 터치 입력은 컨트롤러가 없는 프리뷰에서 동작하지 않는다. 탭/길게 누르기 판정 로직(단위 테스트)과 그 뒤의 핸들러 흐름만 검증했다. 실제 터치 이벤트 수신은 기기에서만 확인할 수 있다.
  - 방향 코드를 횟수(1·2·3회)로 할지 길이로 할지는 실제로 느껴 본 뒤 정한다. 지금은 횟수 방식이다.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
