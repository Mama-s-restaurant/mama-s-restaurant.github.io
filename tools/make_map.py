#!/usr/bin/env python3
"""Genera src/lib/mapdata.js: la piantina del Camping Conca d'Oro (base SVG senza i locali).
Coordinate ricavate dalla piantina ufficiale (2000x1394). I locali li aggiunge guest.js."""
import json, math, pathlib

W, H = 2000, 1394
# ---- piazzole: (etichette, primo centro, ultimo centro, rotazione, tipo)
# tipo: s = piazzola, m = mobilhome/lodge, l = fronte lago
R = []
def row(labels, a, b, rot=-11, kind='s', w=40, h=33):
    labels = labels.split()
    n = len(labels)
    for i, lab in enumerate(labels):
        t = i / (n - 1) if n > 1 else 0
        R.append((lab, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, rot, kind, w, h))
def pts(spec, rot=0, kind='s', w=36, h=30):
    for lab, x, y in spec:
        R.append((lab, x, y, rot, kind, w, h))

# CAMPING
row('240 241 242 243 244 245 246 247 248', (1315, 385), (1645, 325), kind='m')
row('221 222', (1322, 437), (1372, 428)); row('223 224 225 226', (1430, 413), (1550, 390)); row('227 228', (1595, 378), (1633, 370))
row('201 202', (1325, 472), (1380, 460)); row('203 204 205 206', (1435, 448), (1555, 422)); row('207 208', (1600, 412), (1638, 405))
row('187 188 189 190 190A', (1608, 458), (1775, 422)); row('167 168 169 170 170A', (1615, 490), (1780, 456))
row('181 182', (1335, 515), (1390, 502)); row('183 184 185 186', (1442, 492), (1567, 466))
row('161 162', (1338, 545), (1393, 532)); row('163 164 165 166', (1447, 522), (1572, 497))
row('147 148 149 150 150A', (1625, 532), (1795, 500)); row('127 128 129 130 130A', (1630, 563), (1800, 528))
row('143 144 145 146', (1455, 563), (1580, 540)); row('123 124 125 126', (1460, 594), (1585, 570))
row('137 138 139', (1195, 615), (1278, 600)); row('140', (1325, 590), (1325, 590))
row('117 118 119', (1198, 645), (1283, 628)); row('120', (1328, 618), (1328, 618))
row('107 108 109 110 110A', (1638, 607), (1812, 575)); row('87 88 89 90 90A', (1645, 642), (1818, 608))
row('103 104 105 106', (1467, 640), (1590, 617)); row('83 84 85 86', (1472, 675), (1598, 652))
row('100 101 102', (1340, 662), (1422, 647)); row('80 81 82', (1345, 698), (1428, 682))
row('97 98 99', (1207, 687), (1292, 672)); row('77 78 79', (1212, 722), (1298, 707))
row('67 68 69 70 70A', (1655, 687), (1830, 655)); row('47 48 49 50 50A', (1660, 725), (1835, 690))
row('63 64 65 66', (1482, 720), (1608, 697)); row('43 44 45 46', (1490, 755), (1613, 733))
row('60 61 62', (1352, 745), (1438, 728)); row('40 41 42', (1358, 780), (1443, 765))
row('57 58 59', (1220, 772), (1307, 756)); row('37 38 39', (1228, 808), (1315, 792))
row('27 28 29 30 30A', (1668, 770), (1848, 738)); row('17 18 19 20 20A', (1675, 805), (1855, 773), kind='l')
row('23 24 25 26', (1497, 800), (1620, 780)); row('13 14 15 16', (1505, 840), (1625, 815), kind='l')
row('10 11XL 12XL', (1370, 834), (1455, 826), kind='l', w=42)
row('7 8 9', (1240, 853), (1320, 838), kind='l'); row('4 5 6', (1098, 882), (1180, 865), kind='l')
row('1A 1XL 2XL 3XL', (925, 925), (1050, 897), kind='l', w=42)
row('135 136', (1095, 632), (1138, 624)); row('115 116', (1098, 660), (1140, 654))
row('94 95 96', (1065, 717), (1148, 700)); row('74 75 76', (1070, 750), (1155, 733))
row('91 92 93', (945, 740), (1020, 726), w=37); row('71S 71 72 73', (912, 777), (1025, 757), w=37)
row('54 55 56', (1080, 795), (1165, 780)); row('34 35 36', (1087, 832), (1170, 817))
row('51S 51 52 53', (925, 828), (1035, 806), w=37); row('31S 31 32 33', (930, 862), (1040, 842), w=37)
# GARDEN
pts([('28', 677, 634), ('29', 681, 677), ('30', 686, 716), ('31', 692, 755), ('32', 699, 797), ('33', 706, 846),
     ('34', 713, 894), ('35', 720, 942), ('1', 730, 998)], rot=-6, kind='m', w=40, h=38)
pts([('27', 737, 662), ('14', 783, 657), ('26', 742, 704), ('15', 789, 699), ('25', 747, 746), ('16', 795, 740),
     ('24', 754, 788), ('17', 802, 781), ('23', 762, 845), ('18', 813, 838), ('22', 768, 885), ('19', 820, 877),
     ('21', 773, 929), ('20', 827, 920)], rot=-6, kind='m', w=46, h=40)
pts([('12', 843, 680), ('11', 850, 724), ('10', 858, 768), ('9', 865, 813), ('8', 874, 860), ('7', 884, 907), ('6', 893, 950)],
    rot=-8, kind='m', w=36, h=42)
row('2 3 4 5', (770, 992), (860, 966), rot=-14, kind='l', w=30, h=30)
# RIVER
pts([('19', 290, 770), ('20', 285, 735), ('21', 280, 697), ('22', 273, 659), ('23', 267, 618), ('24', 261, 573),
     ('25', 256, 528), ('26', 250, 486), ('27', 243, 440), ('28', 233, 401)], rot=-6, kind='m', w=36, h=36)
pts([('29', 196, 383), ('30', 162, 367)], rot=24, kind='m', w=34, h=26)
pts([('32', 130, 357), ('33', 148, 410), ('34', 194, 432), ('35', 156, 452), ('36', 184, 480), ('37', 187, 513),
     ('38', 198, 547), ('39', 207, 582), ('40', 220, 657), ('41', 225, 689), ('42', 230, 720), ('43', 233, 751)],
    rot=-8, kind='m', w=36, h=30)
pts([('48', 226, 928), ('49', 222, 962), ('50', 212, 993), ('51', 204, 1024), ('52', 194, 1052), ('53', 186, 1080),
     ('54', 178, 1106), ('55', 170, 1132), ('56', 162, 1162), ('57', 147, 1188), ('58', 122, 1207)], rot=14, w=34, h=28)
pts([('1', 58, 1247), ('2', 92, 1242), ('3', 128, 1236), ('4', 166, 1230), ('5', 197, 1219), ('6', 224, 1215),
     ('7', 250, 1210), ('8', 276, 1207), ('9', 304, 1205)], rot=-4, kind='l', w=30, h=34)
pts([('11', 350, 1215), ('10', 354, 1249)], rot=-4, kind='l', w=32, h=32)
pts([('12', 346, 1185), ('13', 341, 1151), ('14', 337, 1120), ('15', 331, 1087), ('16', 326, 1055), ('17', 319, 1023)],
    rot=-8, w=36, h=31)
pts([('63S', 242, 1063), ('62S', 272, 1063), ('65', 240, 1096), ('64', 278, 1093), ('67', 237, 1130), ('66', 277, 1125),
     ('69', 222, 1165), ('70', 259, 1160), ('68', 294, 1155)], rot=-4, w=34, h=31)

FILL = {'s': '#FFFFFF', 'm': '#ECE7D1', 'l': '#F6F3E7'}

def pitch(lab, x, y, rot, kind, w, h):
    fs = 15 if len(lab) <= 3 else 12.5
    return (f'<g transform="translate({x:.0f} {y:.0f}) rotate({rot})"><rect x="{-w/2:.1f}" y="{-h/2:.1f}" width="{w}" height="{h}" rx="5" '
            f'fill="{FILL[kind]}" stroke="#B9B5A4" stroke-width="1.2"/><text y="5.2" font-size="{fs}">{lab}</text></g>')

def path(points, close=True):
    d = 'M' + ' L'.join(f'{x} {y}' for x, y in points)
    return d + (' Z' if close else '')

def smooth(points, close=True):
    # Catmull-Rom -> Bezier, per contorni morbidi "disegnati a mano"
    p = points + (points[:3] if close else [])
    n = len(points)
    rng = range(n) if close else range(n - 1)
    def P(i):
        if close: return points[i % n]
        return points[max(0, min(n - 1, i))]
    d = f'M{P(0)[0]} {P(0)[1]}'
    for i in rng:
        p0, p1, p2, p3 = P(i - 1), P(i), P(i + 1), P(i + 2)
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f' C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]} {p2[1]}'
    return d + (' Z' if close else '')

s = []
# terreno
s.append(f'<rect width="{W}" height="{H}" fill="#F6F3E7"/>')
# acqua: Toce a sinistra + lago in basso
water = [(0, 0), (40, 0), (55, 200), (45, 330), (85, 600), (100, 800), (60, 1000), (20, 1180), (30, 1290), (200, 1300),
         (400, 1275), (560, 1185), (760, 1085), (930, 1030), (1120, 975), (1320, 935), (1520, 915), (1700, 905), (1880, 895),
         (1860, 990), (1770, 1090), (1690, 1190), (1660, 1300), (1680, H), (0, H)]
s.append(f'<path d="{smooth(water)}" fill="#D3DEDD"/>')
# spiaggia
beach = [(30, 1270), (40, 1230), (120, 1265), (330, 1262), (390, 1235), (560, 1135), (760, 1040), (930, 985), (1120, 930),
         (1320, 890), (1520, 868), (1700, 860), (1870, 845), (1890, 880), (1700, 905), (1520, 915), (1320, 935), (1120, 975),
         (930, 1030), (760, 1085), (560, 1185), (400, 1275), (200, 1300)]
s.append(f'<path d="{smooth(beach)}" fill="#ECE7D1"/>')
# onde
for x, y in [(520, 1300), (900, 1190), (1250, 1090), (700, 1350), (1100, 1300), (300, 1360)]:
    s.append(f'<path d="M{x} {y} c14 -9 26 -9 40 0 s26 9 40 0" stroke="#8FA6A4" stroke-width="2.4" fill="none" opacity=".55"/>')
s.append('<text x="1340" y="1180" font-size="44" font-weight="500" fill="#57534A">Lago Maggiore</text>')
# alberi (ciuffi morbidi)
trees = [(120, 250), (190, 230), (380, 300), (470, 270), (560, 350), (640, 300), (700, 430), (620, 440), (380, 420), (400, 520),
         (900, 200), (930, 90), (1200, 60), (1430, 120), (1560, 170), (1700, 120), (1880, 240), (1950, 420), (1940, 600),
         (1950, 780), (1960, 1000), (1880, 1150), (1760, 1300), (1950, 1300), (540, 640), (520, 760), (560, 880), (600, 970),
         (400, 1080), (440, 1140), (520, 1060), (130, 850), (980, 380), (760, 270),
         (1000, 90), (1320, 40), (1820, 380), (1830, 1210)]
for x, y in trees:
    s.append(f'<circle cx="{x}" cy="{y}" r="28" fill="#E6E0CA"/>')
# strade
ROAD = ' stroke-linecap="round" stroke-linejoin="round" fill="none"'
roads = [
    [(840, 0), (930, 170), (1040, 360), (1100, 445)],
    [(452, 600), (470, 552), (640, 522), (900, 505), (1100, 450), (1290, 395), (1500, 340), (1840, 320)],
    [(70, 0), (75, 300), (240, 335), (300, 410), (305, 790), (320, 900), (345, 1000), (355, 1180)],
    [(452, 600), (455, 950), (430, 990)],
    [(250, 900), (265, 1000), (285, 1180)],
    [(640, 525), (650, 620), (700, 1000)],
]
for col, w in (('#DEDACA', 29), ('#FFFFFF', 26)):   # prima i bordi sottili, poi le strade bianche
    for r in roads:
        s.append(f'<path d="{smooth(r, close=False)}" stroke="{col}" {ROAD} stroke-width="{w}"/>')
# area camping (piazzale chiaro)
camp = [(868, 735), (880, 700), (1040, 600), (1180, 585), (1180, 470), (1300, 400), (1660, 330), (1850, 330), (1885, 820), (1470, 885),
        (1200, 900), (905, 955)]
s.append(f'<path d="{path(camp)}" fill="#FBFAF4" stroke="#DEDACA" stroke-width="1.5" stroke-linejoin="round"/>')
garden = [(650, 600), (920, 640), (915, 965), (750, 1035), (700, 1030)]
s.append(f'<path d="{path(garden)}" fill="#FBFAF4" stroke="#DEDACA" stroke-width="1.5" stroke-linejoin="round"/>')
# campi sportivi
s.append('<g transform="rotate(-14 1170 230)"><rect x="1040" y="160" width="140" height="150" rx="6" fill="#E6E0CA" stroke="#FFFFFF" stroke-width="4"/>'
         '<rect x="1195" y="160" width="110" height="150" rx="6" fill="#E6E0CA" stroke="#FFFFFF" stroke-width="4"/>'
         '<line x1="1110" y1="160" x2="1110" y2="310" stroke="#FFFFFF" stroke-width="3"/><circle cx="1110" cy="235" r="22" stroke="#FFFFFF" stroke-width="3" fill="none"/></g>')
s.append('<text x="1075" y="300" text-anchor="start" font-size="17" fill="#57534A" transform="rotate(-14 1075 300)">Football</text>')
s.append('<text x="1205" y="270" text-anchor="start" font-size="17" fill="#57534A" transform="rotate(-14 1205 270)">Beach volley</text>')
# piscina
pool = [(867.4, 588), (873, 574), (888, 567), (910, 569), (933, 567.6), (954, 557), (970, 548), (988, 544.6), (1008, 550), (1020, 562),
        (1021, 576), (1012, 590), (990, 602), (952, 613), (941, 624), (940, 638), (945, 660), (942, 676), (930, 687), (916, 689.6),
        (900, 686), (890, 673), (890, 660), (893.6, 642), (893, 626), (888, 615), (875, 604)]   # contorno ricalcato dalla piantina originale
for col, w in (('#DEDACA', 23), ('#FFFFFF', 20)):
    s.append(f'<path d="{smooth(pool)}" fill="{col}" stroke="{col}" stroke-width="{w}"/>')
s.append(f'<path d="{smooth(pool)}" fill="#BFD0CF" stroke="#8FA6A4" stroke-width="1.5"/>')
# parco giochi
s.append('<path d="M1160 560 L1290 528 L1300 575 L1172 606Z" fill="#E6E0CA"/>')

# icone di servizio (cerchi con simbolo)
def badge(x, y, sym):
    return f'<g transform="translate({x} {y})"><rect x="-17" y="-17" width="34" height="34" rx="8" fill="#000"/><text y="7" font-size="20" font-weight="700" fill="#fff">{sym}</text></g>'
for x, y in [(52, 110), (1140, 348), (420, 990), (612, 692)]:
    s.append(badge(x, y, 'P'))
# WC
for x, y in [(1035, 650), (1390, 580), (1700, 370), (230, 860)]:
    s.append(f'<g transform="translate({x} {y})"><rect x="-22" y="-15" width="44" height="30" rx="8" fill="#000"/><text y="6" font-size="15" font-weight="700" fill="#fff">WC</text></g>')
# reception
s.append('<g transform="translate(1105 455)"><rect x="-17" y="-17" width="34" height="34" rx="8" fill="#000"/><text y="7" font-size="20" font-weight="700" fill="#fff">R</text></g>')
s.append('<text x="1078" y="420" text-anchor="end" font-size="20" font-weight="700" fill="#000">Reception</text>')
# nord
s.append('<g transform="translate(1900 110) rotate(35)"><circle r="44" fill="#fff" stroke="#000" stroke-width="1.5"/>'
         '<path d="M0 -36 L10 0 L0 -6 L-10 0Z" fill="#000"/><path d="M0 36 L10 0 L0 6 L-10 0Z" fill="none" stroke="#000" stroke-width="2"/>'
         '<text y="-44" font-size="20" font-weight="700" transform="translate(0 -6)">N</text></g>')

# piazzole
s.append('<g font-family="DM Sans, sans-serif" font-weight="600" text-anchor="middle" fill="#2B2A24">')
s += [pitch(*p) for p in R]
s.append('</g>')

# cartelli di zona
def sign(x, y, label):
    return f'<text x="{x}" y="{y}" font-family="Lovelo, DM Sans, sans-serif" font-weight="900" font-size="48" fill="#000">{label}</text>'
signs = [sign(190, 1352, 'RIVER'), sign(880, 1130, 'GARDEN'), sign(1450, 1000, 'CAMPING')]

base = ''.join(s)
signs = ''.join(signs)
out = pathlib.Path(__file__).resolve().parent.parent / 'src/lib/mapdata.js'
out.write_text('// Generato da tools/make_map.py: non modificare a mano.\n'
               f'export const MAP_W = {W}, MAP_H = {H};\n'
               f'export const MAP_BASE = {json.dumps(base, ensure_ascii=False)};\n'
               f'export const MAP_SIGNS = {json.dumps(signs, ensure_ascii=False)};\n'
               # edifici dei locali: centro x, y, larghezza, altezza, rotazione (segnati da Giulia l'1/1/2027)
               "export const MAP_BUILDINGS = { river: [298, 952, 52, 76, -16], pool: [760, 606, 98, 42, -8], rest: [1207, 535, 68, 48, -12], market: [1268, 518, 42, 48, -12] };\n"
               # etichette dei locali: angolo in alto a sinistra, dove non coprono le piazzole
               "export const MAP_LABELS = { river: [340, 902], pool: [680, 530], rest: [964, 482], market: [1168, 438] };\n"
               "export const MAP_RECEPTION = [1105, 455];\n")
print(len(R), 'piazzole,', len(base) // 1024, 'KB')
