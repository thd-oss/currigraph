#!/usr/bin/env python3
"""
사회정서학습(SEL) · 인성교육 테마 3학년 전체 교육과정 재구성 프리셋(data/advanced_presets.json) 및
표준 모드 SEL 추천 시나리오 4종(data/recommendations.json 확장) 생성·검증 스크립트.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent

SEL_MODULES: list[dict[str, Any]] = [
    {
        "id": "SEL_T01",
        "semester": 1,
        "plannedWeekStart": 1,
        "plannedWeekEnd": 4,
        "title": "나만의 빛깔을 찾고 마음을 다독이는 시간",
        "selCompetency": "자기인식 · 자기관리",
        "characterVirtues": ["정직", "성실", "자존"],
        "drivingQuestion": "나는 어떤 강점과 감정을 가지고 있으며, 감정이 흔들릴 때 스스로를 다독이고 안전하게 배움의 출발선에 서려면 어떻게 해야 할까?",
        "color": "#0D9488",
        "memo": "CASEL 자기인식·자기관리를 축으로 도덕 자아·감정·성실, 국어 독서·문장·시 감상·매체 예절, 수학 세 자리 수 덧셈·뺄셈과 시간 관리, 과학 안전 수칙, 사회 시간·연표, 음악 바른 자세 가창을 통합합니다.",
        "atomIds": [
            # 1주차: 안전한 출발과 고유한 나
            "ATOM_MUS_01", "ATOM_MOR_01", "ATOM_KOR_01", "ATOM_KOR_09", "ATOM_KOR_10",
            "ATOM_SCI_01", "ATOM_SCI_02", "ATOM_MATH_01",
            # 2주차: 감정 읽기와 마음 다독이기
            "ATOM_MOR_02", "ATOM_KOR_03", "ATOM_MUS_03", "ATOM_MATH_02", "ATOM_MATH_03",
            # 3주차: 내 시간의 주인 되기
            "ATOM_SOC_05", "ATOM_MATH_13", "ATOM_MATH_14", "ATOM_MOR_03", "ATOM_KOR_05", "ATOM_KOR_06",
            # 4주차: 나의 빛깔 성장 연표 & 마음 책 전시
            "ATOM_MOR_04", "ATOM_SOC_06", "ATOM_KOR_02", "ATOM_MUS_06",
        ],
        "customActivities": [
            {"id": "ACT_SEL01_01", "kind": "INTRO", "title": "내 마음 감정 온도계 · 우리 반 약속 열기", "hours": 1, "note": "아침 감정 신호등 만들기 및 4주 프로젝트 핵심 질문 공유"},
            {"id": "ACT_SEL01_02", "kind": "PRESENTATION", "title": "나의 강점 연표 · 마음 책 소개 전시회", "hours": 1, "note": "교실 갤러리 워크(성장 연표·감각 시·책 소개 카드 전시) 및 서로 강점 쪽지 나눔"},
        ],
        "deliverables": [
            "내 마음 감정 온도계·안전 약속판 (1주)",
            "나의 하루 시간 약속표 (3주)",
            "나의 빛깔 성장 연표 & 마음 책 소개 전시 (4주)",
        ],
        "dailyRoutines": [
            {"timing": "아침 3분", "title": "감정 온도계 체크인", "detail": "등교 후 자신의 감정 색깔·단어를 선택하고, 2주차 자기 격려 좌우명 한 줄 읽기"},
            {"timing": "하교 2분", "title": "시간 약속표 점검", "detail": "3~4주차 스스로 정한 하루 시간 약속 1가지를 정직하게 체크(○/△)하며 자기관리 습관화"},
        ],
        "assessmentRubric": [
            {
                "area": "자기인식 · 감정 표현",
                "standardIds": ["[4도01-01]", "[4국05-04]", "[4음01-02]"],
                "criteria": "자신의 강점과 감정을 구체적 어휘·감각적 시·악기 표현으로 드러내고 긍정적으로 수용하는가?",
            },
            {
                "area": "자기관리 · 시간 활용",
                "standardIds": ["[4도01-03]", "[4수03-13]", "[4수03-14]", "[4사02-01]"],
                "criteria": "초·분·시 단위 계산을 바탕으로 실천 가능한 하루 계획을 세우고, 나의 주요 사건을 시간순 연표로 정리하는가?",
            },
            {
                "area": "안전 · 정직한 소통",
                "standardIds": ["[4국06-03]", "[4국02-05]", "[4국04-03]"],
                "criteria": "온라인·발표 자료 활용 시 출처를 밝히고, 상대를 배려하는 분명한 문장으로 소통하는가?",
            },
        ],
        "weeklyFlow": [
            {
                "week": 1,
                "phase": "열기",
                "title": "안전한 출발과 고유한 나",
                "focus": "서로의 이름을 익히고 고유한 나를 탐색하며, 국어 매체 윤리 직후 과학 디지털 안전을 연계해 위계 역전을 해소합니다.",
                "steps": [
                    {"id": "SEL_S01", "order": 1, "kind": "ACTIVITY", "refId": "ACT_SEL01_01", "selNote": "아침 감정 신호등 만들기, 4주 프로젝트 질문 공유"},
                    {"id": "SEL_S02", "order": 2, "kind": "ATOM", "refId": "ATOM_MUS_01", "selNote": "3/4박자 리듬 이름 놀이로 친구 이름·장점 기억하기"},
                    {"id": "SEL_S03", "order": 3, "kind": "ATOM", "refId": "ATOM_MOR_01", "selNote": "‘나의 가치 열매’ 탐색으로 강점과 고유한 빛깔 찾기"},
                    {"id": "SEL_S04", "order": 4, "kind": "ATOM", "refId": "ATOM_KOR_01", "selNote": "4주차 전시를 목표로 ‘내 마음을 닮은 책’ 고르고 예측 읽기 시작"},
                    {"id": "SEL_S05", "order": 5, "kind": "ATOM", "refId": "ATOM_KOR_09", "selNote": "학급 패들렛·댓글에서 상대를 배려하는 언어 약속 만들기"},
                    {"id": "SEL_S06", "order": 6, "kind": "ATOM", "refId": "ATOM_KOR_10", "selNote": "타인의 글·그림을 정직하게 인용하고 출처 표기 익히기"},
                    {"id": "SEL_S07", "order": 7, "kind": "ATOM", "refId": "ATOM_SCI_01", "selNote": "안전한 교실 탐구 복장·도구 사용·비상 대처 익히기"},
                    {"id": "SEL_S08", "order": 8, "kind": "ATOM", "refId": "ATOM_SCI_02", "selNote": "국어 매체 윤리 직후 연계 — 댓글 예절·저작권을 과학 디지털 탐구 수칙에 즉시 적용"},
                    {"id": "SEL_S09", "order": 9, "kind": "ATOM", "refId": "ATOM_MATH_01", "selNote": "우리 반 ‘칭찬·감사 구슬’ 누적 수 계산으로 받아올림 덧셈 익히기"},
                ],
            },
            {
                "week": 2,
                "phase": "탐구 ①",
                "title": "감정 읽기와 마음 다독이기",
                "focus": "일상 속 감정을 알아차리고 감각적 시와 노래·악기로 표현하며 자기 격려 전략을 익힙니다.",
                "steps": [
                    {"id": "SEL_S10", "order": 10, "kind": "ATOM", "refId": "ATOM_MOR_02", "selNote": "3단계 호흡·멈춤 연습 및 나만의 자기 격려 좌우명 만들기"},
                    {"id": "SEL_S11", "order": 11, "kind": "ATOM", "refId": "ATOM_KOR_03", "selNote": "기쁨·속상함·설렘 등 내 감정을 색·소리·촉감의 감각 시로 지어 낭송"},
                    {"id": "SEL_S12", "order": 12, "kind": "ATOM", "refId": "ATOM_MUS_03", "selNote": "「모두 다 꽃이야」 자존감 가창 + 감정 변화를 악기·물체 음색으로 표현"},
                    {"id": "SEL_S13", "order": 13, "kind": "ATOM", "refId": "ATOM_MATH_02", "selNote": "독서 쪽수 목표와 남은 쪽수 계산 등 실생활 받아내림 뺄셈 연습"},
                    {"id": "SEL_S14", "order": 14, "kind": "ATOM", "refId": "ATOM_MATH_03", "selNote": "학급 목표·독서량·준비물 수량을 어림하고 합리적으로 판단하기"},
                ],
            },
            {
                "week": 3,
                "phase": "탐구 ②",
                "title": "내 시간의 주인 되기",
                "focus": "도덕 시간 관리 × 수학 초 단위 계산 × 사회 시간 표현을 집중 융합해 하루 시간 약속을 세웁니다.",
                "steps": [
                    {"id": "SEL_S15", "order": 15, "kind": "ATOM", "refId": "ATOM_SOC_05", "selNote": "어제·오늘·내일 시간 표현 익히고 달력에 기억에 남는 감정·성장 순간 기록"},
                    {"id": "SEL_S16", "order": 16, "kind": "ATOM", "refId": "ATOM_MATH_13", "selNote": "1분=60초 관계 이해, 마음 진정 60초 호흡 타이머와 연결해 시·분·초 읽기"},
                    {"id": "SEL_S17", "order": 17, "kind": "ATOM", "refId": "ATOM_MATH_14", "selNote": "등교·독서·놀이·휴식 소요 시간을 직접 더하고 빼며 실제 하루 시간 계산"},
                    {"id": "SEL_S18", "order": 18, "kind": "ATOM", "refId": "ATOM_MOR_03", "selNote": "수학으로 계산한 여유 시간 기반 ‘나의 하루 시간 약속표’ 작성 및 1주 실천 시작"},
                    {"id": "SEL_S19", "order": 19, "kind": "ATOM", "refId": "ATOM_KOR_05", "selNote": "‘누가·어찌하다/어떠하다’ 짜임으로 나의 다짐·자기 격려 문장 분명하게 쓰기"},
                    {"id": "SEL_S20", "order": 20, "kind": "ATOM", "refId": "ATOM_KOR_06", "selNote": "1주차에 고른 ‘내 마음의 책’ 인상 깊은 구절을 알맞은 속도·억양으로 낭독 연습"},
                ],
            },
            {
                "week": 4,
                "phase": "정리·나눔",
                "title": "나의 빛깔 성장 연표 & 마음 책 전시",
                "focus": "1~3주의 기록을 성장 연표와 마음 책 소개로 완성해 나누며 첫 달을 마무리합니다.",
                "steps": [
                    {"id": "SEL_S21", "order": 21, "kind": "ATOM", "refId": "ATOM_MOR_04", "selNote": "이순신·김정호 사례와 3주차 ‘시간 약속표’ 실천 결과 성찰하기"},
                    {"id": "SEL_S22", "order": 22, "kind": "ATOM", "refId": "ATOM_SOC_06", "selNote": "태어나서 3학년까지 나의 성장·감정 장면을 조사해 ‘나의 빛깔 성장 연표’ 제작"},
                    {"id": "SEL_S23", "order": 23, "kind": "ATOM", "refId": "ATOM_KOR_02", "selNote": "1주차에 고르고 3주차에 낭독한 ‘내 마음의 책’을 카드·그림·낭독으로 소개 준비"},
                    {"id": "SEL_S24", "order": 24, "kind": "ATOM", "refId": "ATOM_MUS_06", "selNote": "가족 연표와 연결해 감사 노래 부르기 + 생활 속 안전 노래 나누기"},
                    {"id": "SEL_S25", "order": 25, "kind": "ACTIVITY", "refId": "ACT_SEL01_02", "selNote": "교실 갤러리 워크(연표·감각 시·책 소개 카드 전시), 서로 강점 쪽지 남기기"},
                ],
            },
        ],
        "completedStepIds": [],
    },
    {
        "id": "SEL_T02",
        "semester": 1,
        "plannedWeekStart": 5,
        "plannedWeekEnd": 8,
        "title": "표정과 말로 마음을 전하고 어울리는 우리",
        "selCompetency": "사회적 인식 · 관계기술",
        "characterVirtues": ["효", "배려", "소통"],
        "drivingQuestion": "가족과 친구의 마음을 헤아리고, 말투·표정·높임말·음악을 활용해 서로를 존중하며 따뜻하게 마음을 전하려면 어떻게 해야 할까?",
        "color": "#2563EB",
        "memo": "공감 1·2·3단계와 가족 효·우애, 국어 준언어·비언어 표현·인물 성격·편지·높임 표현·존중 대화, 사회 주변 장소·디지털 공유, 수학 평면도형, 과학 힘·수평, 음악 리듬·리코더 기초를 엮습니다.",
        "atomIds": [
            "ATOM_MOR_05", "ATOM_MOR_06", "ATOM_MOR_09", "ATOM_MOR_10",
            "ATOM_KOR_04", "ATOM_KOR_07", "ATOM_KOR_08", "ATOM_KOR_13", "ATOM_KOR_14", "ATOM_KOR_26", "ATOM_KOR_27",
            "ATOM_SOC_01", "ATOM_SOC_02", "ATOM_SOC_03",
            "ATOM_MATH_04", "ATOM_MATH_05", "ATOM_MATH_06", "ATOM_MATH_07",
            "ATOM_SCI_03", "ATOM_SCI_04",
            "ATOM_MUS_02", "ATOM_MUS_04", "ATOM_MUS_05", "ATOM_MUS_09",
        ],
        "customActivities": [
            {"id": "ACT_SEL02_01", "kind": "INQUIRY", "title": "공감 3단계 역할극과 감사·사과 편지 쓰기", "hours": 2, "note": "인물 성격 추론·높임·존중 대화 예절을 실제 갈등 해결에 적용"},
            {"id": "ACT_SEL02_02", "kind": "PRESENTATION", "title": "우리 주변 고마운 장소·사람 감사 카드 전달", "hours": 1, "note": "사회 도움 장소 조사와 디지털 공유 예절 실천"},
        ],
    },
    {
        "id": "SEL_T03",
        "semester": 1,
        "plannedWeekStart": 9,
        "plannedWeekEnd": 13,
        "title": "똑같이 나누고 함께 힘을 모으는 공정한 교실",
        "selCompetency": "책임 있는 의사결정 · 협동",
        "characterVirtues": ["공정", "협동", "책임"],
        "drivingQuestion": "교실과 우리 마을에서 모두에게 공정하게 나누고 합리적으로 결정하며, 서로 힘을 모아 문제를 해결하려면 어떤 기준과 약속이 필요할까?",
        "color": "#D97706",
        "memo": "도덕 공정·약자 배려·공정 무역과 수학 나눗셈·분수(등분할·크기 비교)·곱셈을 공정 배분 문제로 직결하고, 과학 저울·지레/빗면, 사회 살기 좋은 곳·과거 자료 조사, 국어 메모·간추리기·사실과 의견·쓰기 계획, 음악 장단·셈여림 협동을 결합합니다.",
        "atomIds": [
            "ATOM_MOR_11", "ATOM_MOR_12",
            "ATOM_MATH_08", "ATOM_MATH_09", "ATOM_MATH_10", "ATOM_MATH_11", "ATOM_MATH_15", "ATOM_MATH_16",
            "ATOM_SCI_05", "ATOM_SCI_06",
            "ATOM_SOC_04", "ATOM_SOC_07", "ATOM_SOC_08",
            "ATOM_KOR_11", "ATOM_KOR_12", "ATOM_KOR_15", "ATOM_KOR_16",
            "ATOM_MUS_07", "ATOM_MUS_08", "ATOM_MUS_10",
        ],
        "customActivities": [
            {"id": "ACT_SEL03_01", "kind": "INQUIRY", "title": "똑같이 나누기 공정 배분·사회적 약자 도우미 설계", "hours": 2, "note": "등분할 분수·나눗셈과 지레·빗면 원리로 공정 규칙과 편리한 장치 고안"},
            {"id": "ACT_SEL03_02", "kind": "PRESENTATION", "title": "사실·의견 구분 공정 교실 토의 및 약속 제정", "hours": 1, "note": "국어 메모·사실과 의견 비교 기반 합리적 의사결정 경험"},
        ],
    },
    {
        "id": "SEL_T04",
        "semester": 1,
        "plannedWeekStart": 14,
        "plannedWeekEnd": 17,
        "title": "작은 생명의 한살이와 우리 고장을 지키는 마음",
        "selCompetency": "생명 공감 · 공동체 유대",
        "characterVirtues": ["존중", "배려", "책임"],
        "drivingQuestion": "주변의 작은 생명과 우리가 살아가는 고장 시흥의 발자취를 돌보고 기록하며, 함께 살아가는 마음을 어떻게 표현할 수 있을까?",
        "color": "#059669",
        "memo": "도덕 생명 존중·감수성과 과학 동물·식물·한살이 탐구 전체, 사회 시흥 옛날·오늘날 변화 조사 보고서, 수학 길이(mm·km)·소수 한 자리 수, 국어 독서 계획·경험 비교·원인과 결과, 음악 경기도 민요·장구를 통합합니다.",
        "atomIds": [
            "ATOM_MOR_13", "ATOM_MOR_14",
            "ATOM_SCI_07", "ATOM_SCI_08", "ATOM_SCI_09", "ATOM_SCI_10", "ATOM_SCI_11", "ATOM_SCI_12",
            "ATOM_SCI_13", "ATOM_SCI_14", "ATOM_SCI_15",
            "ATOM_MATH_12", "ATOM_MATH_17",
            "ATOM_SOC_09", "ATOM_SOC_10",
            "ATOM_KOR_17", "ATOM_KOR_18", "ATOM_KOR_19",
            "ATOM_MUS_11",
        ],
        "customActivities": [
            {"id": "ACT_SEL04_01", "kind": "INQUIRY", "title": "배추흰나비·식물 돌봄 일기와 생명 존중 다짐", "hours": 2, "note": "과학 한살이 관찰을 도덕 생명 감수성·국어 경험 비교와 연결"},
            {"id": "ACT_SEL04_02", "kind": "PRESENTATION", "title": "시흥 생명·변화 지키기 기록 발표회", "hours": 1, "note": "길이(km) 안내 지도와 고장 변화 조사 보고서 공유"},
        ],
    },
    {
        "id": "SEL_T05",
        "semester": 2,
        "plannedWeekStart": 18,
        "plannedWeekEnd": 21,
        "title": "AI·디지털 세상에서 지키는 정직과 배려",
        "selCompetency": "디지털 사회정서 · 책임 의사결정",
        "characterVirtues": ["정직", "예절", "책임"],
        "drivingQuestion": "인공지능과 온라인 소통이 일상이 된 세상에서, 거짓 정보를 가려내고 서로의 인권과 마음을 지키는 디지털 시민으로 살아가려면 어떻게 해야 할까?",
        "color": "#0284C7",
        "memo": "도덕 AI 로봇 윤리·정보통신 윤리, 국어 출처 신뢰성·초상권·개인 정보 보호·온라인 글쓰기·토의·발표, 사회 지능정보화·통신 변화·예절, 수학 곱셈·나눗셈 확장, 과학 물질 성질·설계를 통합합니다.",
        "atomIds": [
            "ATOM_MOR_07", "ATOM_MOR_08",
            "ATOM_KOR_20", "ATOM_KOR_21", "ATOM_KOR_22", "ATOM_KOR_24", "ATOM_KOR_25",
            "ATOM_SOC_11", "ATOM_SOC_12", "ATOM_SOC_21", "ATOM_SOC_22", "ATOM_SOC_23",
            "ATOM_MATH_18", "ATOM_MATH_19", "ATOM_MATH_20", "ATOM_MATH_21", "ATOM_MATH_22",
            "ATOM_SCI_16", "ATOM_SCI_17", "ATOM_SCI_18",
        ],
        "customActivities": [
            {"id": "ACT_SEL05_01", "kind": "INTRO", "title": "AI 돌봄 딜레마 토의 및 가짜 뉴스 판별 미션", "hours": 1, "note": "도덕 AI 윤리와 국어 출처 확인·신뢰성 기준 통합"},
            {"id": "ACT_SEL05_02", "kind": "PRESENTATION", "title": "정직한 온라인 소통 4컷 카드 뉴스 발행", "hours": 1, "note": "초상권·개인 정보 보호 체크리스트 적용"},
        ],
    },
    {
        "id": "SEL_T06",
        "semester": 2,
        "plannedWeekStart": 22,
        "plannedWeekEnd": 25,
        "title": "편견을 넘어 세계와 옛 문화를 품는 열린 마음",
        "selCompetency": "사회적 인식 · 다양성 포용",
        "characterVirtues": ["존중", "배려", "소통"],
        "drivingQuestion": "서로 다른 나라의 문화와 옛사람들의 삶, 그리고 둥근 지구 위의 바다를 편견 없이 바라보고 어우러져 살아가려면 어떤 마음이 필요할까?",
        "color": "#0369A1",
        "memo": "사회 세계화·문화 다양성·편견/차별 극복·옛날/세시 풍속과 국어 낱말 의미 관계·국어사전, 수학 원/컴퍼스·이산량/진·가·대분수, 과학 지구·바다·갯벌 보전, 음악 세계 민요·웃다리풍물·향발무·리코더 오른손을 묶습니다.",
        "atomIds": [
            "ATOM_SOC_13", "ATOM_SOC_14", "ATOM_SOC_15", "ATOM_SOC_16", "ATOM_SOC_17",
            "ATOM_KOR_28", "ATOM_KOR_29",
            "ATOM_MATH_23", "ATOM_MATH_24", "ATOM_MATH_25", "ATOM_MATH_26",
            "ATOM_SCI_19", "ATOM_SCI_20", "ATOM_SCI_21",
            "ATOM_MUS_12", "ATOM_MUS_13", "ATOM_MUS_14", "ATOM_MUS_17",
        ],
        "customActivities": [
            {"id": "ACT_SEL06_01", "kind": "INQUIRY", "title": "편견 깨기 말모이 사전 · 갯벌 가치 조사", "hours": 2, "note": "국어사전·낱말 분류로 다름을 존중하는 표현 모으기"},
            {"id": "ACT_SEL06_02", "kind": "PRESENTATION", "title": "세계 민요·전통 문화 어울림 마당", "hours": 1, "note": "컴퍼스 원형 엠블럼과 세계 민요·리코더 합주 나눔"},
        ],
    },
    {
        "id": "SEL_T07",
        "semester": 2,
        "plannedWeekStart": 26,
        "plannedWeekEnd": 30,
        "title": "소리와 음악으로 마음을 어루만지고 건강을 지키는 우리",
        "selCompetency": "정서 조절 · 마음 돌봄",
        "characterVirtues": ["배려", "협동", "책임"],
        "drivingQuestion": "소리와 음악, 이야기로 서로의 지친 마음을 어루만지고, 모두의 건강과 안전을 지키는 생활 습관을 어떻게 함께 키워갈 수 있을까?",
        "color": "#0F766E",
        "memo": "과학 소리·소음 줄이기·감염병 예방과 음악 그림 악보·수화 표현·타악기·장단·합주, 사회 교통 문제 해결·안전, 국어 이야기 감상·의견과 이유 글쓰기를 결합해 마음 치유·건강 공동체를 만듭니다.",
        "atomIds": [
            "ATOM_SCI_22", "ATOM_SCI_23", "ATOM_SCI_24", "ATOM_SCI_25", "ATOM_SCI_26", "ATOM_SCI_27",
            "ATOM_MUS_15", "ATOM_MUS_16", "ATOM_MUS_18", "ATOM_MUS_19", "ATOM_MUS_20",
            "ATOM_SOC_18", "ATOM_SOC_19", "ATOM_SOC_20",
            "ATOM_KOR_30", "ATOM_KOR_31",
        ],
        "customActivities": [
            {"id": "ACT_SEL07_01", "kind": "INQUIRY", "title": "마음 안정 소리·30초 손 씻기 홍보 노래 창작", "hours": 2, "note": "소음 줄이기·감염병 예방 실천을 리듬·수화·그림 악보로 표현"},
            {"id": "ACT_SEL07_02", "kind": "PRESENTATION", "title": "서로를 응원하는 우리 반 치유·건강 음악회", "hours": 2, "note": "이야기 낭독·합주와 함께 학급 격려 메시지 나누기"},
        ],
    },
    {
        "id": "SEL_T08",
        "semester": 2,
        "plannedWeekStart": 31,
        "plannedWeekEnd": 34,
        "title": "데이터로 살피고 행동하는 따뜻한 지구 시민",
        "selCompetency": "공동체 연대 · 생태 공생",
        "characterVirtues": ["책임", "협동", "공생"],
        "drivingQuestion": "동식물과 지구에 공감하고 물·자원 사용량을 직접 재어 그림그래프로 분석한 뒤, 모두의 내일을 지키는 실천을 어떻게 함께 이어갈 수 있을까?",
        "color": "#B45309",
        "memo": "도덕 생명 공감·공정 배분·생태 공생 피날레와 수학 들이·무게·그림그래프 데이터 분석, 국어 순서·방법 보고 글쓰기를 결합해 한 해의 사회정서·인성 성장을 실천 캠페인으로 마무리합니다.",
        "atomIds": [
            "ATOM_MOR_15", "ATOM_MOR_16",
            "ATOM_MATH_27", "ATOM_MATH_28", "ATOM_MATH_29", "ATOM_MATH_30", "ATOM_MATH_31", "ATOM_MATH_32",
            "ATOM_KOR_23",
        ],
        "customActivities": [
            {"id": "ACT_SEL08_01", "kind": "INQUIRY", "title": "우리 반 물·쓰레기 실측과 공생 행동 데이터 분석", "hours": 2, "note": "들이·무게 측정 후 그림그래프로 공동체 과제 진단"},
            {"id": "ACT_SEL08_02", "kind": "PRESENTATION", "title": "한 해의 마음 성장 기록 · 생태 공생 선언식", "hours": 2, "note": "전 학년 실천 보고서 공유 및 자기·상호 성찰 서클"},
        ],
    },
]

NEW_SEL_RECS: list[dict[str, Any]] = [
    {
        "id": "REC_SEL_01",
        "semester": 1,
        "category": "사회정서·인성",
        "title": "나를 알고 감정을 다독이는 시작 주간",
        "drivingQuestion": "나의 고유한 강점과 감정을 발견하고, 친구와 따뜻하게 마음을 나누며 안전하게 새 학기를 시작할 수 있을까?",
        "unitIds": ["MOR_S1_U01", "MOR_S1_U02", "KOR_S1_R01", "MUS_S1_U01"],
        "recommendedWeekStart": 1,
        "recommendedWeekEnd": 5,
        "expectedSavedHours": 2,
        "rationale": "도덕 '나를 찾아 떠나는 여행'(자아·감정 조절)·'성실하게 사는 삶'을 국어 독서 단원(마음 책 소개) 및 음악 '내 친구 이름'·'모두 다 꽃이야'와 엮어 자기인식·자기관리 기반을 다집니다.",
        "keyStandardIds": ["[4도01-01]", "[4도01-02]", "[4국05-03]", "[4음01-01]"],
        "resolvesEdgeIds": [],
        "color": "#0D9488",
    },
    {
        "id": "REC_SEL_02",
        "semester": 1,
        "category": "사회정서·인성",
        "title": "표정과 편지로 마음을 잇는 공감 교실",
        "drivingQuestion": "가족과 친구의 말과 행동을 단서로 마음을 헤아리고, 배려하는 표현으로 관계를 더 따뜻하게 가꿀 수 있을까?",
        "unitIds": ["MOR_S1_U03", "KOR_S1_U01", "KOR_S1_U05"],
        "recommendedWeekStart": 5,
        "recommendedWeekEnd": 13,
        "expectedSavedHours": 3,
        "rationale": "도덕 '함께하는 우리 가족'(효·우애)과 국어 '생생하게 표현해요'(표정·몸짓·말투)·'인물에게 마음을 전해요'(인물 추론·편지 쓰기)를 연결해 사회적 인식과 관계기술을 실제 글쓰기로 이어갑니다.",
        "keyStandardIds": ["[4도02-01]", "[4국01-03]", "[4국03-03]", "[4국05-02]"],
        "resolvesEdgeIds": [],
        "color": "#2563EB",
    },
    {
        "id": "REC_SEL_03",
        "semester": 2,
        "category": "사회정서·인성",
        "title": "다름을 존중하고 공감하는 열린 세상",
        "drivingQuestion": "서로 다른 감정과 문화를 편견 없이 이해하고, 존중하는 대화와 음악으로 어울려 살아갈 수 있을까?",
        "unitIds": ["MOR_S2_U05", "SOC_S2_U01_2", "KOR_S2_U04"],
        "recommendedWeekStart": 19,
        "recommendedWeekEnd": 28,
        "expectedSavedHours": 3,
        "rationale": "도덕 '너와 나의 공감'(공감 1·2·3단계)과 사회 '다양한 문화가 어우러지는 사회'(편견·차별 극복), 국어 '높임 표현과 존중하는 대화'를 통합해 다양성 포용 역량을 기릅니다.",
        "keyStandardIds": ["[4도02-02]", "[4사03-02]", "[4국01-04]", "[4국04-02]"],
        "resolvesEdgeIds": [],
        "color": "#0369A1",
    },
    {
        "id": "REC_SEL_04",
        "semester": 2,
        "category": "사회정서·인성",
        "title": "공정·생명 존중으로 잇는 지구 시민 프로젝트",
        "drivingQuestion": "공정한 규칙과 생명 존중의 태도를 바탕으로, 우리 반과 생태 공동체의 문제를 해결하는 실천을 제안할 수 있을까?",
        "unitIds": ["MOR_S2_U06", "MOR_S2_U07", "MOR_S2_U08", "SCI_S2_U02"],
        "recommendedWeekStart": 26,
        "recommendedWeekEnd": 34,
        "expectedSavedHours": 3,
        "rationale": "도덕 '공정하게 행동해요'·'생명을 존중해요'·'더 나은 세상을 향한 탐구'와 과학 '지구와 바다'(갯벌의 가치와 보전)를 결합해 책임 있는 의사결정과 생태 공생 실천으로 마무리합니다.",
        "keyStandardIds": ["[4도03-01]", "[4도04-01]", "[4도04-02]", "[4과11-03]"],
        "resolvesEdgeIds": [],
        "color": "#059669",
    },
]


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def save_json(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    atoms = load_json(ROOT / "data" / "content_atoms.json")
    units = load_json(ROOT / "data" / "units.json")
    standards = load_json(ROOT / "data" / "standards.json")
    edges = load_json(ROOT / "data" / "edges.json")
    core_templates = load_json(ROOT / "data" / "advanced_templates.json")
    recs = load_json(ROOT / "data" / "recommendations.json")

    atom_map = {a["id"]: a for a in atoms}
    unit_ids = {u["id"] for u in units}
    std_ids = {s["id"] for s in standards}
    edge_ids = {e["id"] for e in edges}
    g3_std_ids = {sid for u in units for sid in u.get("standardIds", [])}

    # 1. SEL 8대 주제 검증 (149/149 무손실·중복0, 114/114 기준, 역전0)
    seen: dict[str, str] = {}
    week_by_atom: dict[str, tuple[int, str]] = {}
    covered_stds: set[str] = set()
    sel_out: list[dict[str, Any]] = []

    for mod in SEL_MODULES:
        for aid in mod["atomIds"]:
            if aid not in atom_map:
                raise ValueError(f"미존재 원자: {aid} in {mod['id']}")
            if aid in seen:
                raise ValueError(f"중복 배당: {aid} ({seen[aid]} & {mod['id']})")
            seen[aid] = mod["id"]
            week_by_atom[aid] = (mod["plannedWeekStart"], mod["id"])
            covered_stds.update(atom_map[aid].get("standardIds", []))
        sel_out.append({**mod, "driveFolderId": None, "driveFolderUrl": None})

    missing = set(atom_map.keys()) - set(seen.keys())
    if missing:
        raise ValueError(f"미배당 원자 {len(missing)}개: {sorted(missing)}")

    missing_stds = g3_std_ids - covered_stds
    if missing_stds:
        raise ValueError(f"누락 성취기준: {sorted(missing_stds)}")

    inversions = []
    for a in atoms:
        tw, tm = week_by_atom[a["id"]]
        for pid in a.get("prerequisiteAtomIds", []):
            pw, pm = week_by_atom[pid]
            if pw > tw:
                inversions.append((pid, atom_map[pid]["title"], pm, pw, "->", a["id"], a["title"], tm, tw))
    if inversions:
        for inv in inversions:
            print("INVERSION:", inv)
        raise ValueError(f"SEL 프리셋 위계 역전 {len(inversions)}건!")

    presets = [
        {
            "id": "PRESET_SEL_CHARACTER",
            "label": "사회정서·인성 중심 8대 주제",
            "badge": "SEL·인성",
            "modules": sel_out,
        },
        {
            "id": "PRESET_CORE_THEMATIC",
            "label": "생활·탐구 중심 8대 주제",
            "badge": "기본안",
            "modules": core_templates,
        },
    ]
    save_json(ROOT / "data" / "advanced_presets.json", presets)
    save_json(ROOT / "data" / "advanced_modules.json", sel_out)

    # SEL_T01 weeklyFlow 무결성 검증
    t01 = sel_out[0]
    t01_act_map = {act["id"]: act for act in t01["customActivities"]}
    flow_atom_ids: list[str] = []
    flow_act_ids: list[str] = []
    flow_hours = 0
    week_summary = []
    for wk in t01.get("weeklyFlow", []):
        wk_hours = 0
        for st in wk.get("steps", []):
            if st["kind"] == "ATOM":
                if st["refId"] not in atom_map:
                    raise ValueError(f"weeklyFlow 미존재 원자: {st['refId']}")
                flow_atom_ids.append(st["refId"])
                wk_hours += atom_map[st["refId"]]["coreHours"]
            elif st["kind"] == "ACTIVITY":
                if st["refId"] not in t01_act_map:
                    raise ValueError(f"weeklyFlow 미존재 활동: {st['refId']}")
                flow_act_ids.append(st["refId"])
                wk_hours += t01_act_map[st["refId"]]["hours"]
            else:
                raise ValueError(f"weeklyFlow 알 수 없는 kind: {st['kind']}")
        flow_hours += wk_hours
        week_summary.append(f"{wk['week']}주({len(wk['steps'])}단계/{wk_hours}h)")
    if set(flow_atom_ids) != set(t01["atomIds"]) or len(flow_atom_ids) != len(t01["atomIds"]):
        raise ValueError("SEL_T01 weeklyFlow 원자 집합 불일치")
    if set(flow_act_ids) != set(t01_act_map.keys()) or len(flow_act_ids) != len(t01_act_map):
        raise ValueError("SEL_T01 weeklyFlow 활동 집합 불일치")
    print(f"OK! SEL_T01 weeklyFlow: {len(flow_atom_ids)+len(flow_act_ids)}단계, {flow_hours}h | {' · '.join(week_summary)}")

    # 2. 표준 모드 recommendations.json 확장 (12 -> 16, 중복 ID 없이 멱등)
    existing_by_id = {r["id"]: r for r in recs}
    for nr in NEW_SEL_RECS:
        for uid in nr["unitIds"]:
            if uid not in unit_ids:
                raise ValueError(f"추천 {nr['id']} 미존재 단원: {uid}")
        for sid in nr["keyStandardIds"]:
            if sid not in std_ids:
                raise ValueError(f"추천 {nr['id']} 미존재 성취기준: {sid}")
        for eid in nr["resolvesEdgeIds"]:
            if eid not in edge_ids:
                raise ValueError(f"추천 {nr['id']} 미존재 엣지: {eid}")
        existing_by_id[nr["id"]] = nr

    merged_recs = list(existing_by_id.values())
    save_json(ROOT / "data" / "recommendations.json", merged_recs)

    total_core = sum(a["coreHours"] for a in atoms)
    total_act = sum(sum(act["hours"] for act in m["customActivities"]) for m in sel_out)
    print(f"OK! PRESET_SEL_CHARACTER: {len(sel_out)}주제, {len(seen)}/{len(atom_map)}원자, {len(covered_stds & g3_std_ids)}/{len(g3_std_ids)}기준, {total_core}+{total_act}={total_core+total_act}h, 역전=0")
    print(f"OK! recommendations.json: {len(merged_recs)}건 (SEL 4종 포함)")
    for m in sel_out:
        ch = sum(atom_map[aid]["coreHours"] for aid in m["atomIds"])
        ah = sum(act["hours"] for act in m["customActivities"])
        subjs = sorted({atom_map[aid]["subject"] for aid in m["atomIds"]})
        stds_m = len({sid for aid in m["atomIds"] for sid in atom_map[aid].get("standardIds", [])})
        print(f"  {m['id']} ({m['plannedWeekStart']:02d}~{m['plannedWeekEnd']:02d}주) [{m['selCompetency']}] {m['title']} — {len(m['atomIds'])}원자 · {stds_m}기준 · {ch}+{ah}={ch+ah}h · {','.join(subjs)}")


if __name__ == "__main__":
    main()
