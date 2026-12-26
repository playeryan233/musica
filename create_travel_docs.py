from docx import Document
from docx.shared import Inches, Pt, RGBColor, Mm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.text import WD_BREAK
from docx.enum.section import WD_SECTION
import os

OUT_DIR = '/Users/yan/workspace/project/musica'
PROTOCOL = os.path.join(OUT_DIR, '旅游地点输出协议.docx')
OUTPUT = os.path.join(OUT_DIR, '国内外旅游地点清单（按输出协议）.docx')

BLUE = '4F81BD'
LIGHT_BLUE = 'D9EAF7'
LIGHT_ROW = 'F7F9FC'
GRAY = 'D9D9D9'
DARK = '1F1F1F'


def set_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn('w:shd'))
    if shd is None:
        shd = OxmlElement('w:shd')
        tcPr.append(shd)
    shd.set(qn('w:fill'), fill)


def set_cell_border(cell, **kwargs):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcBorders = tcPr.first_child_found_in('w:tcBorders')
    if tcBorders is None:
        tcBorders = OxmlElement('w:tcBorders')
        tcPr.append(tcBorders)
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        if edge in kwargs:
            edge_data = kwargs.get(edge)
            tag = 'w:{}'.format(edge)
            element = tcBorders.find(qn(tag))
            if element is None:
                element = OxmlElement(tag)
                tcBorders.append(element)
            for key in ['sz', 'val', 'color', 'space']:
                if key in edge_data:
                    element.set(qn('w:{}'.format(key)), str(edge_data[key]))


def set_cell_margins(cell, top=80, start=90, bottom=80, end=90):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcMar = tcPr.first_child_found_in('w:tcMar')
    if tcMar is None:
        tcMar = OxmlElement('w:tcMar')
        tcPr.append(tcMar)
    for m, v in [('top', top), ('start', start), ('bottom', bottom), ('end', end)]:
        node = tcMar.find(qn(f'w:{m}'))
        if node is None:
            node = OxmlElement(f'w:{m}')
            tcMar.append(node)
        node.set(qn('w:w'), str(v))
        node.set(qn('w:type'), 'dxa')


def set_repeat_table_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement('w:tblHeader')
    tblHeader.set(qn('w:val'), 'true')
    trPr.append(tblHeader)


def set_cell_text(cell, text, bold=False, color=DARK, size=9.5, align=None):
    cell.text = ''
    p = cell.paragraphs[0]
    if align is not None:
        p.alignment = align
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.05
    r = p.add_run(text)
    r.bold = bold
    r.font.size = Pt(size)
    r.font.color.rgb = RGBColor.from_string(color)
    r.font.name = 'Times New Roman'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP


def add_hyperlink(paragraph, text, url, color='0563C1', underline=True, bold=False, size=9.5):
    part = paragraph.part
    r_id = part.relate_to(url, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', is_external=True)
    hyperlink = OxmlElement('w:hyperlink')
    hyperlink.set(qn('r:id'), r_id)
    new_run = OxmlElement('w:r')
    rPr = OxmlElement('w:rPr')
    c = OxmlElement('w:color')
    c.set(qn('w:val'), color)
    rPr.append(c)
    if underline:
        u = OxmlElement('w:u')
        u.set(qn('w:val'), 'single')
        rPr.append(u)
    if bold:
        b = OxmlElement('w:b')
        rPr.append(b)
    sz = OxmlElement('w:sz')
    sz.set(qn('w:val'), str(int(size*2)))
    rPr.append(sz)
    rFonts = OxmlElement('w:rFonts')
    rFonts.set(qn('w:ascii'), 'Times New Roman')
    rFonts.set(qn('w:hAnsi'), 'Times New Roman')
    rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    rPr.append(rFonts)
    new_run.append(rPr)
    t = OxmlElement('w:t')
    t.text = text
    new_run.append(t)
    hyperlink.append(new_run)
    paragraph._p.append(hyperlink)
    return hyperlink


def set_doc_defaults(doc, landscape=False):
    section = doc.sections[0]
    if landscape:
        section.orientation = WD_ORIENT.LANDSCAPE
        section.page_width = Mm(297)
        section.page_height = Mm(210)
    else:
        section.page_width = Mm(210)
        section.page_height = Mm(297)
    section.top_margin = Mm(16)
    section.bottom_margin = Mm(16)
    section.left_margin = Mm(15)
    section.right_margin = Mm(15)
    styles = doc.styles
    for name in ['Normal', 'Body Text']:
        if name in styles:
            s = styles[name]
            s.font.name = 'Times New Roman'
            s._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
            s.font.size = Pt(10.5)
            s.paragraph_format.space_after = Pt(6)
            s.paragraph_format.line_spacing = 1.1
    for name, size, color in [('Title', 19, DARK), ('Heading 1', 15, DARK), ('Heading 2', 12.5, DARK)]:
        s = styles[name]
        s.font.name = 'Times New Roman'
        s._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
        s.font.size = Pt(size)
        s.font.bold = True
        s.font.color.rgb = RGBColor.from_string(color)
        s.paragraph_format.space_before = Pt(10 if name != 'Title' else 0)
        s.paragraph_format.space_after = Pt(6)
        s.paragraph_format.keep_with_next = True
    # footer
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run('旅游地点研究工作文档')
    r.font.size = Pt(8)
    r.font.color.rgb = RGBColor(100,100,100)
    r.font.name = 'Times New Roman'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    p.add_run()._r.append(OxmlElement('w:ptab'))
    fld = OxmlElement('w:fldSimple')
    fld.set(qn('w:instr'), 'PAGE')
    p._p.append(fld)


def add_title(doc, title, subtitle=None):
    p = doc.add_paragraph(style='Title')
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run(title)
    r.font.name = 'Times New Roman'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    if subtitle:
        p2 = doc.add_paragraph()
        p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p2.paragraph_format.space_after = Pt(12)
        r2 = p2.add_run(subtitle)
        r2.font.size = Pt(10)
        r2.font.color.rgb = RGBColor(90,90,90)
        r2.font.name = 'Times New Roman'
        r2._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')


def add_bullet(doc, text, level=0):
    style = 'List Bullet' if level == 0 else 'List Bullet 2'
    p = doc.add_paragraph(style=style)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.05
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    return p


def add_number(doc, text):
    p = doc.add_paragraph(style='List Number')
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.05
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    return p


def add_hyperlink_paragraph(cell, label, url, trailing=''):
    cell.text = ''
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.05
    add_hyperlink(p, label, url, size=8.8)
    if trailing:
        r = p.add_run(trailing)
        r.font.size = Pt(8.8)
        r.font.name = 'Times New Roman'
        r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP


def style_table(table, header=True, font_size=9.2):
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = 'Table Grid'
    for i, row in enumerate(table.rows):
        if i == 0 and header:
            set_repeat_table_header(row)
        for cell in row.cells:
            set_cell_margins(cell)
            set_cell_border(cell, top={'val':'single','sz':'4','color':GRAY}, bottom={'val':'single','sz':'4','color':GRAY}, left={'val':'single','sz':'4','color':GRAY}, right={'val':'single','sz':'4','color':GRAY})
            if i == 0 and header:
                set_cell_shading(cell, BLUE)
                for p in cell.paragraphs:
                    for r in p.runs:
                        r.font.color.rgb = RGBColor(255,255,255)
                        r.bold = True
            elif i % 2 == 0:
                set_cell_shading(cell, LIGHT_ROW)


def add_table_header(table, headers, size=9.2):
    hdr = table.rows[0].cells
    for cell, text in zip(hdr, headers):
        set_cell_text(cell, text, bold=True, color='FFFFFF', size=size, align=WD_ALIGN_PARAGRAPH.CENTER)
    style_table(table, header=True, font_size=size)


def add_note(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(text)
    r.italic = True
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor(90,90,90)
    r.font.name = 'Times New Roman'
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Hiragino Sans GB')
    return p

# Data

domestic = [
('北京','北京','A 2024年接待游客3.72亿人次，旅游总花费6722.4亿元。','北京市政府数据','https://www.beijing.gov.cn/ywdt/gzdt/202502/t20250215_4010971.html'),
('天津','天津','A 2024年接待国内游客2.61亿人次，国内旅游收入2930.98亿元。','天津市政府公报','https://www.tj.gov.cn/sq/tjgb/202503/t20250324_6890361.html'),
('河北','秦皇岛、承德、石家庄—正定','B/C 2024年国庆全省接待游客6519.7万人次，三地对应滨海、皇家园林和古城线路。','河北省文旅厅','https://whly.hebei.gov.cn/c/2024-10-21/578659.html'),
('山西','大同、太原、忻州—五台山','B/C 2024年前11个月重点监测景区接待游客9863.66万人次，覆盖云冈石窟、晋祠和五台山。','大同市政府','https://www.dt.gov.cn/dtszf/sxyw/202501/9b4243e23a184799afc18f1ee024b.shtml'),
('内蒙古自治区','呼伦贝尔、呼和浩特、鄂尔多斯','A 2024年接待国内游客2.73亿人次，旅游花费约4140亿元。','内蒙古文旅公开数据','https://szb.nmgnews.com.cn/nmgrb/resfile/2025-01-25/02/nmgrb2025012502.pdf'),
('辽宁','大连、沈阳、丹东','A 2024年全省接待游客65219.7万人次，旅游收入6325.2亿元。','辽宁省政府发布会','https://www.ln.gov.cn/web/spzb/2025nxwfbh/2025021214511333428/index.shtml'),
('吉林','长春、长白山、吉林市','B 2023—2024雪季接待国内游客约1.25亿人次，冰雪资源带动明显。','吉林省文旅厅','https://whhlyt.jl.gov.cn/zwgk/tjsj/202504/t20250418_9181481.html'),
('黑龙江','哈尔滨、牡丹江—镜泊湖','A 2024年全省接待国内游客2.812亿人次，哈尔滨单城约1.79亿人次。','黑龙江省统计公报','https://hlj.gov.cn/hlj/c108419/202504/c00_31866784.shtml'),
('上海','上海','A 2024年接待国内游客3.903亿人次，国内旅游收入4972.64亿元。','上海市文旅局','https://whlyj.sh.gov.cn/tjzl/20250527/4468038bff1a454497366fcc99e91941.html'),
('江苏','南京、苏州、无锡','A 2024年接待境内外游客10.9亿人次，旅游总收入13405亿元。','江苏省统计公报','https://www.jiangsu.gov.cn/module/download/downfile.jsp?classid=0&filename=5d8e39bd308040dbb1985759563b5e48.pdf'),
('浙江','杭州、宁波、嘉兴—乌镇西塘','B/C 2024年五一全省接待游客3198万人次，过夜游客1722.1万人次，杭州为全国性热门目的地。','浙江公开数据','https://zjrb.zjol.com.cn/images/2024-05/07/zjrb2024050700004v01n.pdf'),
('安徽','黄山、合肥、池州—九华山','A/B 黄山市2024年接待游客9222.9万人次，旅游总花费841.77亿元。','黄山市公开报告','https://www.huangshan.gov.cn/group1/M00/19/5F/wKiM92eOEI6AYlYvAArWTmVgggM234.pdf'),
('福建','厦门、福州、泉州','A 2024年全省接待国内游客64533.40万人次，旅游花费8065.16亿元。','福建省统计公报','https://fj.gov.cn/zwgk/sjfb/tjgb/202503/t20250313_6779048.htm'),
('江西','南昌、景德镇、上饶—婺源三清山','A/B 2024年旅游接待和收入均增长约14%，南昌A级景区接待游客约6920万人次。','南昌景区客流数据','https://www.ctnews.com.cn/paper/att/202502/11/612459d7-1618-428f-97ae-97a082dcf4d0.pdf'),
('山东','青岛、济南、烟台','A 2024年全省接待游客超过9亿人次，旅游收入超过1万亿元。','文化和旅游部山东报道','https://www.mct.gov.cn/whzx/qgwhxxlb/sd/202503/t20250324_958977.htm'),
('河南','郑州、洛阳、开封','A 2024年接待游客10.65亿人次，旅游收入10304.13亿元。','文化和旅游部河南报道','https://www.mct.gov.cn/wlbphone/wlbydd/xxfb/qglb/hn/202502/t20250211_958342.html'),
('湖北','武汉、宜昌、恩施','A 2024年全省接待游客8.69亿人次，旅游收入8737.92亿元。','湖北省文旅厅','https://wlt.hubei.gov.cn/bmdt/mtjj/202505/t20250520_5656715.shtml'),
('湖南','长沙、张家界、湘西凤凰','A 2024年国内游客约7.39亿人次，游客总花费约1.07万亿元；张家界入境客流增长明显。','湖南省统计公报','https://tjj.hunan.gov.cn/hntj/tjfx/tjgb/jjfzgb/202503/t20250321_33619135.html'),
('广东','广州、深圳、珠海','A 2024年全省接待游客约8.74亿人次，旅游收入约1.1万亿元。','广东省文旅厅','https://whly.gd.gov.cn/attachment/0/589/589686/4761755.pdf'),
('广西壮族自治区','桂林、南宁、北海','A/B 南宁2024年接待游客超过1.76亿人次，桂林漓江和北海银滩为重点目的地。','广西公开旅游数据','https://sub.gxnews.com.cn/staticpages/20250121/newgx678f6d5d-21733700.shtml'),
('海南','三亚、海口、万宁','A 2024年全省接待游客9720.78万人次，三亚接待3385.16万人次。','海南旅游公开数据','https://society.yunnan.cn/system/2025/01/24/033377459.shtml'),
('重庆','重庆主城、武隆、大足','A 2024年接待国内游客4.73亿人次，过夜游客1.2亿人次。','重庆市文旅委','https://whlyw.cq.gov.cn/sjfb/202506/t20250617_14719822.html'),
('四川','成都、九寨沟、乐山—峨眉山','B 2024年九寨沟接待游客585.94万人次，乐山市接待国内游客超过1亿人次。','四川旅游公开数据','https://abazhou.gov.cn/abazhou/c101955/202501/cafcd4471be7455cb6709003fe7278f3.shtml'),
('贵州','贵阳、安顺—黄果树、黔东南—西江','A/B 贵阳贵安2024年接待国内游客约1.67亿人次，安顺接待游客近5900万人次。','贵州公开数据','https://www.gzstv.com/a/6d863ed1a2d44895b19914dfe4d604ef'),
('云南','昆明、丽江、大理','A 2024年全省旅游总花费约1.14万亿元，丽江接待游客8064.33万人次。','云南省人大公开信息','https://www.ynrd.gov.cn/html/2025/meitijuji_0121/4041680.html?show=2025new'),
('西藏自治区','拉萨、林芝','A/C 2024年全区接待游客超过6389万人次，拉萨市接待国内外游客4324.44万人次。','拉萨市统计公报','https://tjj.lasa.gov.cn/tjj/tjgb/202504/7a535618dbfa409fb68c93867d13a334.shtml'),
('陕西','西安、延安、华山','A 2024年全省接待国内游客8.17亿人次，西安接待游客约2.78亿人次。','文化和旅游部陕西报道','https://www.mct.gov.cn/wlbphone/wlbydd/xxfb/qglb/sx_9787/202501/t20250117_957933.html'),
('甘肃','兰州、敦煌、张掖','A/B 2024年全省接待游客4.51亿人次，敦煌接待游客首次突破2000万人次。','甘肃省公开数据','https://www.gs.xinhua.org/20250121/ea8b578024714c1489f66a463c912685/c.html'),
('青海','西宁—塔尔寺、青海湖、茶卡盐湖','A/B 2024年全省接待游客5378.3万人次，茶卡盐湖游客量突破200万人次。','青海省公开数据','https://www.qhnews.com/newscenter/system/2025/02/16/030352993.shtml'),
('宁夏回族自治区','银川—中卫沙坡头','A/B 2024年全区接待国内游客8124.96万人次，旅游收入766.45亿元。','宁夏统计公报','https://szb.nxrb.cn/nxrb/pad/con/202504/25/content_157253.html'),
('新疆维吾尔自治区','乌鲁木齐、伊犁、喀什','A/C 2024年全区接待游客3.02亿人次，旅游花费3595.42亿元。','新疆维吾尔自治区政府','https://www.xinjiang.gov.cn/xinjiang/xwfb/202506/841d1b0400314c249da2081865c08080.shtml'),
]

foreign = [
('韩国',1,'+652%'),('日本',2,'+990%'),('美国',3,'+211%'),('泰国',4,'+339%'),('澳大利亚',7,'+1008%'),('新加坡',8,'+466%'),('马来西亚',9,'+651%'),('意大利',10,'+232%'),('越南',11,'+392%'),('印度尼西亚',12,'+596%'),('加拿大',13,'+248%'),('菲律宾',14,'+381%'),('英国',16,'+525%'),('西班牙',17,'+239%'),('老挝',18,'+431%'),('俄罗斯',19,'+758%'),('德国',20,'+329%'),('阿联酋',21,'+272%')
]


def build_protocol():
    doc = Document()
    set_doc_defaults(doc, landscape=False)
    add_title(doc, '旅游地点输出协议', '版本 1.0｜用于中国游客导向的国内外旅游地点检索与统一输出')
    p = doc.add_paragraph()
    p.add_run('适用范围  ').bold = True
    p.add_run('本协议用于从公开网络资料中筛选国内省级行政区的代表性旅游地点，以及中国游客出境需求较高的国外国家或地区，并为后续景点和美食检索提供统一格式。')

    doc.add_heading('1. 输出目标', level=1)
    add_bullet(doc, '国内覆盖大陆31个省级行政区。港澳台单独列出。地点统一到城市或旅游区域。')
    add_bullet(doc, '国内每个省级行政区输出1—3个地点。省内热度高时取3个，中等时取2个，客流特别少时取1个。')
    add_bullet(doc, '国外首批输出15—20个中国游客较多的国家或地区。国家过大时，再落到重点城市或旅游区域。')
    add_bullet(doc, '每个最终地点继续展开3—10个必打卡景点和3—5个当地美食。')

    doc.add_heading('2. 数据口径', level=1)
    add_bullet(doc, '统计年度优先使用最新可得的完整年度。第一轮以2024年为主，并在每条记录中保留统计年份。')
    add_bullet(doc, '省级游客接待量、城市接待量、景区客流和航旅预订量分别记录，不直接相加或直接进行精确横向排名。')
    add_bullet(doc, '游客人次用于规模判断，旅游收入用于消费规模辅助判断，平台订单和搜索用于趋势判断。')
    add_bullet(doc, '海外预订排名必须标注为预订热度，不写成各国官方入境人数。')
    add_bullet(doc, '每条记录保留来源名称、来源链接、统计年份、发布日期或检索日期、数据口径。')

    doc.add_heading('3. 热度评分与地点选择', level=1)
    p = doc.add_paragraph('国内地点的初始综合分数采用以下权重。所有指标先在同一省级行政区内标准化。')
    p.paragraph_format.space_after = Pt(4)
    formula = doc.add_paragraph()
    formula.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rr = formula.add_run('热度分 = 50% 官方游客量 + 25% OTA订单或搜索 + 15% 交通与住宿 + 10% 搜索趋势或社交趋势')
    rr.bold = True
    rr.font.size = Pt(10.5)
    add_bullet(doc, '国内候选池先取省内5—10个城市或旅游区域，再按综合分数和地点差异度筛选。')
    add_bullet(doc, '第一名默认入选。第二、第三名需要达到可配置的省内相对阈值，且至少有两类来源支持。')
    add_bullet(doc, '同一城市内的重复景区、同一旅游环线内的重复地点和仅名称不同的别名合并。')
    add_bullet(doc, '国外优先参考中国大陆游客出境航旅预订、官方入境统计、签证和航班便利度，再用OTA报告交叉验证。')

    doc.add_heading('4. 证据等级', level=1)
    t = doc.add_table(rows=1, cols=3)
    add_table_header(t, ['等级', '定义', '适用场景'], size=9.4)
    for row in [
        ('A', '官方全年游客量、旅游收入或城市统计公报', '省级和城市热度主证据'),
        ('B', '官方节假日、重点景区、雪季或专项客流数据', '补充季节性和景区热度'),
        ('C', '官方重点目的地、交通枢纽、世界遗产或公开平台趋势', '用于代表性与可达性判断'),
    ]:
        cells = t.add_row().cells
        for c, val in zip(cells, row): set_cell_text(c, val, size=9.2)
    style_table(t)

    doc.add_heading('5. 来源优先级', level=1)
    add_number(doc, '国家统计局、文化和旅游部、各省市统计局、各级文旅部门和政府公报。')
    add_number(doc, '目的地官方旅游局、景区官网、国家公园、博物馆、世界遗产和非遗名录。')
    add_number(doc, '携程、飞猪、去哪儿、同程、马蜂窝、大众点评和美团等公开平台。平台数据用于趋势补充，并保留平台口径。')
    add_number(doc, '新闻媒体和社交平台用于发现线索，关键事实必须回到官方或独立来源核验。')

    doc.add_heading('6. 景点与美食输出规则', level=1)
    add_bullet(doc, '景点数量为3—10个。排序综合地标性、文化或自然价值、游客热度、独特性、可达性和季节适宜性。')
    add_bullet(doc, '美食数量为3—5个。优先地方代表性、可获得性、菜品独立性和饮食兼容性。')
    add_bullet(doc, '区分景区、街区、路线和单体景点。区分菜品、小吃、食材和餐馆名称。')
    add_bullet(doc, '每个景点和美食条目至少保留一个官方或一手来源，并用一个独立来源交叉验证。')
    add_bullet(doc, '涉及开放时间、预约、价格、签证、限流或安全时，必须标注检索日期。')

    doc.add_heading('7. 标准输出结构', level=1)
    t2 = doc.add_table(rows=1, cols=2)
    add_table_header(t2, ['层级', '字段'], size=9.4)
    schema_rows = [
        ('地点信息', '国家或省份、城市或地区、中文名与当地名、选择理由、热度证据、统计年份'),
        ('必打卡景点', '排名、名称、别名、类别、推荐理由、游览时长、季节或预约提示、来源和核验日期'),
        ('当地美食', '菜名、当地名、口味、代表性、推荐区域、价格或饮食提示、来源和核验日期'),
        ('实用说明', '交通、最佳季节、文化禁忌、数据局限、置信度'),
    ]
    for row in schema_rows:
        cells = t2.add_row().cells
        for c, val in zip(cells, row): set_cell_text(c, val, size=9.2)
    style_table(t2)

    doc.add_heading('8. 质量检查与更新', level=1)
    add_bullet(doc, '检查省级行政区覆盖是否完整，地点数量是否符合1—3个规则。')
    add_bullet(doc, '检查来源是否可打开，统计年份是否写明，数字口径是否与文字一致。')
    add_bullet(doc, '检查景点和美食是否重复，是否出现改名、关闭、限流或行政归属错误。')
    add_bullet(doc, '不确定内容标注“待核实”，不使用未经证实的价格、客流和开放时间。')
    add_bullet(doc, '建议季度检查平台趋势，年度更新官方统计和海外目的地排名。')

    doc.add_heading('9. 本轮执行约定', level=1)
    add_bullet(doc, '本轮地点清单以2024年公开数据为主。国内表输出31个省级行政区，海外表输出18个国家或地区。')
    add_bullet(doc, '港澳台从国外国家名单中单列。海外表的Sabre排名是中国大陆游客航旅预订热度。')
    add_bullet(doc, '本轮文档属于第一阶段地点筛选。景点和美食将在下一阶段按第7节结构展开。')
    add_note(doc, '协议版本与内容可在新年度统计资料发布后更新。更新时保留原统计年份和原始来源，避免覆盖历史口径。')
    doc.save(PROTOCOL)


def build_output():
    doc = Document()
    set_doc_defaults(doc, landscape=True)
    add_title(doc, '国内外旅游地点清单', '按《旅游地点输出协议》生成｜第一阶段地点筛选｜主要依据2024年公开资料')
    p = doc.add_paragraph()
    p.add_run('本轮范围  ').bold = True
    p.add_run('大陆31个省级行政区，以及18个中国游客出境预订热度较高的国外国家或地区。港澳台单列。')
    p = doc.add_paragraph()
    p.add_run('重要说明  ').bold = True
    p.add_run('国内不同地区的游客统计口径并不完全一致。表中A、B、C表示证据等级，数字用于判断省内和区域热度层级，不直接构成跨省精确排名。')

    doc.add_heading('一、国内31个省级行政区', level=1)
    add_note(doc, '地点统一到城市或旅游区域。省级游客量高的地区取3个，客流较少或地理集中地区减少到1—2个。')
    table = doc.add_table(rows=1, cols=4)
    add_table_header(table, ['省级行政区', '第一轮推荐地点', '热度依据', '主要来源'], size=8.9)
    for province, places, basis, source_name, url in domestic:
        cells = table.add_row().cells
        set_cell_text(cells[0], province, size=8.8)
        set_cell_text(cells[1], places, size=8.8)
        set_cell_text(cells[2], basis, size=8.6)
        add_hyperlink_paragraph(cells[3], source_name, url)
    style_table(table)
    # widths approximate
    widths = [Mm(32), Mm(63), Mm(105), Mm(45)]
    for row in table.rows:
        for cell, width in zip(row.cells, widths):
            cell.width = width

    doc.add_heading('二、国外国家或地区', level=1)
    p = doc.add_paragraph()
    p.add_run('热度口径  ').bold = True
    p.add_run('以下排名来自2024年Sabre Market Intelligence中国大陆出境航旅预订数据，统计截至2024年3月31日。该数据反映预订热度，不等同于各国官方入境人次。')
    add_hyperlink(p, 'Travel Weekly Asia完整榜单', 'https://www.travelweekly-asia.com/Travel-News/Travel-Trends/Top-destinations-for-Chinese-travellers-in-2024', size=10.5)
    p.add_run('。携程集团2024年国庆报告对前十名进行了交叉验证。')
    add_hyperlink(p, 'Trip.com集团报告', 'https://investors.trip.com/node/14616/pdf', size=10.5)
    t3 = doc.add_table(rows=1, cols=4)
    add_table_header(t3, ['国家或地区', 'Sabre全球排名', '中国游客预订同比', '筛选说明'], size=9.2)
    for name, rank, growth in foreign:
        cells = t3.add_row().cells
        set_cell_text(cells[0], name, size=9.2)
        set_cell_text(cells[1], str(rank), size=9.2, align=WD_ALIGN_PARAGRAPH.CENTER)
        set_cell_text(cells[2], growth, size=9.2, align=WD_ALIGN_PARAGRAPH.CENTER)
        if name in ['韩国','日本','美国','泰国','澳大利亚','新加坡','马来西亚','越南','印度尼西亚','菲律宾','英国']:
            desc = '出现在携程2024国庆热门出境目的地名单中'
        else:
            desc = '进入Sabre中国游客出境预订榜单，作为长线或区域补充'
        set_cell_text(cells[3], desc, size=9.0)
    style_table(t3)
    widths2 = [Mm(45), Mm(38), Mm(48), Mm(115)]
    for row in t3.rows:
        for cell, width in zip(row.cells, widths2): cell.width = width

    doc.add_heading('三、港澳台单列', level=1)
    p = doc.add_paragraph()
    p.add_run('香港、台湾和澳门未并入国外国家名单。').bold = True
    p.add_run(' 在同一Sabre榜单中，香港排名第5，台湾第6，澳门第15。后续可按中国港澳台目的地单独展开景点和美食。')

    doc.add_heading('四、下一阶段输出', level=1)
    add_bullet(doc, '按照每个地点3—10个景点、3—5种美食的规则展开。')
    add_bullet(doc, '景点记录名称、类别、推荐理由、季节或预约提示、来源和核验日期。')
    add_bullet(doc, '美食记录菜名、口味、地方代表性、推荐区域、饮食提示、来源和核验日期。')
    add_bullet(doc, '对山西、安徽、江西等省份的第三地点，以及青海、宁夏、西藏等低客流地区进行市级数据复核。')
    add_note(doc, '本清单是地点筛选阶段成果，未在本轮展开具体景点和美食。')
    doc.save(OUTPUT)


if __name__ == '__main__':
    build_protocol()
    build_output()
    print(PROTOCOL)
    print(OUTPUT)
