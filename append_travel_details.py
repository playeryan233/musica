from docx import Document
from docx.shared import Pt, RGBColor, Mm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
import os, zipfile

BASE='/Users/yan/workspace/project/musica/国内外旅游地点清单（按输出协议）.docx'
OUT='/Users/yan/workspace/project/musica/国内外旅游地点清单（按输出协议·景点美食版）.docx'
BLUE='4F81BD'; GRAY='D9D9D9'; LIGHT='F7F9FC'; DARK='1F1F1F'

# Each item is location, attractions, foods, tip, source name, source URL
D = {
'北京': [('北京',['故宫博物院（明清宫殿与馆藏）','八达岭长城（长城代表段）','天坛（皇家祭天建筑）'],['北京烤鸭','炸酱面','铜锅涮肉'],'故宫实名预约。长城春秋舒适，冬季注意风雪。','北京文旅','https://www.visitbeijing.com.cn/')],
'天津': [('天津',['五大道（近代建筑街区）','天津古文化街（津味民俗）','天津之眼与海河夜游（城市夜景）'],['狗不理包子','耳朵眼炸糕','煎饼果子'],'海河夜游和天津之眼适合傍晚，节假日提前购票。','天津文旅','https://whly.tj.gov.cn/')],
'河北': [('秦皇岛',['山海关（长城入海处）','老龙头（滨海长城）','北戴河与鸽子窝公园（海滨度假）'],['秦皇岛海鲜','山海关浑锅','驴肉火烧'],'滨海景点夏季旺季，注意潮汐和大风。','河北文旅','https://whly.hebei.gov.cn/'),('承德',['避暑山庄（皇家园林）','普陀宗乘之庙（藏式寺庙）','普宁寺（古建与宗教文化）'],['承德凉粉','荞面饸饹','承德烙糕'],'避暑山庄夏秋较舒适，寺庙注意开放时段。','河北文旅','https://whly.hebei.gov.cn/'),('石家庄—正定',['隆兴寺（古建与佛教艺术）','正定古城墙（古城风貌）','赵州桥（古代桥梁）'],['正定八大碗','缸炉烧饼','驴肉火烧'],'古城夜景适合晚间，宗教场所注意礼仪。','河北文旅','https://whly.hebei.gov.cn/')],
'山西': [('大同',['云冈石窟（北魏石窟艺术）','华严寺（辽金木构）','大同古城墙（城市历史）'],['刀削面','兔头','黄糕'],'云冈石窟建议提前预约，春秋和初冬适合步行。','山西文旅','https://wlt.shanxi.gov.cn/'),('太原',['晋祠（古建园林）','山西博物院（晋文化）','太原古县城（城市历史）'],['过油肉','猫耳朵','太原头脑'],'博物馆和晋祠注意闭馆日公告。','山西文旅','https://wlt.shanxi.gov.cn/'),('忻州—五台山',['五台山（佛教名山）','雁门关（长城关隘）','忻州古城（地方文化）'],['五台山素斋','莜面栲栳栳','羊杂汤'],'五台山海拔较高，夏秋较佳，寺院着装得体。','山西文旅','https://wlt.shanxi.gov.cn/')],
'内蒙古自治区': [('呼伦贝尔',['呼伦贝尔草原（草原风光）','额尔古纳湿地（湿地生态）','满洲里套娃景区（边境城市文化）'],['手把肉','蒙古奶茶','烤全羊'],'6—9月草原景色佳，早晚温差大。','内蒙古文旅','https://wlt.nmg.gov.cn/'),('呼和浩特',['大召寺（宗教与古建）','内蒙古博物院（草原文明）','塞上老街（城市街区）'],['烧麦','烤羊肉','蒙古奶茶'],'寺庙参观注意礼仪，夏季线路较舒适。','内蒙古文旅','https://wlt.nmg.gov.cn/'),('鄂尔多斯',['响沙湾（沙漠度假）','成吉思汗陵（历史文化）','康巴什新区（城市景观）'],['手把肉','烤羊排','莜面'],'沙漠项目关注风沙和高温，春秋体验较好。','内蒙古文旅','https://wlt.nmg.gov.cn/')],
'辽宁': [('大连',['星海广场（滨海城市地标）','老虎滩海洋公园（海洋主题）','滨海路与棒棰岛（海岸风光）'],['海鲜','鲅鱼水饺','海菜包子'],'海滨景点夏季旺季，注意海风。','辽宁文旅','https://whly.ln.gov.cn/'),('沈阳',['沈阳故宫（清代宫殿）','张氏帅府（近代史）','中街（城市商业街区）'],['老边饺子','鸡架','白肉血肠'],'沈阳故宫建议预约，秋季适合城市步行。','辽宁文旅','https://whly.ln.gov.cn/'),('丹东',['鸭绿江断桥（边境历史）','虎山长城（长城景观）','五龙背温泉（休闲度假）'],['丹东海鲜','朝鲜冷面','丹东焖子'],'边境景点遵守拍摄和通行规定。','辽宁文旅','https://whly.ln.gov.cn/')],
'吉林': [('长春',['伪满皇宫博物院（近代史）','净月潭（森林公园）','长影旧址博物馆（电影文化）'],['锅包肉','长春酱肉','朝鲜冷面'],'冰雪季提前确认项目开放情况。','吉林文旅','https://whhlyt.jl.gov.cn/'),('长白山',['长白山天池（火山湖）','长白瀑布（山地景观）','地下森林（原始森林）'],['人参鸡汤','山野菌宴','朝鲜冷面'],'天池受天气影响，需预约并预留换乘时间。','吉林文旅','https://www.changbaishan.gov.cn/'),('吉林市',['雾凇岛（冬季雾凇）','松花湖（山水度假）','北山公园（城市历史）'],['白肉血肠','锅包肉','玉米饼'],'雾凇季通常在冬季，关注道路结冰。','吉林文旅','https://whhlyt.jl.gov.cn/')],
'黑龙江': [('哈尔滨',['圣索菲亚教堂（城市地标）','中央大街（欧式街区）','冰雪大世界（冰雪主题）'],['哈尔滨红肠','列巴','锅包肉'],'冰雪大世界冬季预约，低温环境注意保暖防滑。','黑龙江文旅','https://wlt.hlj.gov.cn/'),('牡丹江—镜泊湖',['镜泊湖（火山湖）','吊水楼瀑布（自然景观）','横道河子俄罗斯风情小镇（历史街区）'],['镜泊湖鱼宴','东北炖菜','粘豆包'],'湖区夏季较佳，雨季注意道路情况。','黑龙江文旅','https://wlt.hlj.gov.cn/')],
'上海': [('上海',['外滩（城市天际线）','豫园（古典园林）','上海博物馆（综合馆藏）'],['小笼包','生煎馒头','蟹粉面'],'博物馆和热门展览需预约，春秋适合城市步行。','上海文旅','https://whlyj.sh.gov.cn/')],
'江苏': [('南京',['中山陵（近代纪念建筑）','总统府（近代史）','夫子庙—秦淮河（古城夜游）'],['盐水鸭','鸭血粉丝汤','南京烤鸭'],'中山陵和南京博物院需预约，春秋适宜。','江苏文旅','https://wlt.jiangsu.gov.cn/'),('苏州',['拙政园（古典园林）','虎丘（吴文化地标）','平江路或周庄（古城水乡）'],['松鼠鳜鱼','苏式面','鲜肉月饼'],'园林旺季预约，水乡适合春秋和夜游。','江苏文旅','https://wlt.jiangsu.gov.cn/'),('无锡',['灵山大佛（佛教文化）','鼋头渚（太湖风光）','南长街（运河街区）'],['无锡小笼包','无锡酱排骨','太湖白鱼'],'鼋头渚樱花季客流大，需提前购票。','江苏文旅','https://wlt.jiangsu.gov.cn/')],
'浙江': [('杭州',['西湖（山水名胜）','灵隐寺（佛教古刹）','西溪湿地（城市湿地）'],['西湖醋鱼','东坡肉','龙井虾仁'],'部分核心景区需要预约，春秋较舒适。','杭州文旅','https://wgly.hangzhou.gov.cn/'),('宁波',['天一阁（藏书楼）','东钱湖（山水度假）','溪口雪窦山（山岳与古镇）'],['宁波汤圆','黄鱼','海鲜面'],'雪窦山适合春秋，海鲜按季节选择。','浙江文旅','https://ct.zj.gov.cn/'),('嘉兴—乌镇西塘',['乌镇（水乡古镇）','西塘（古镇夜景）','南湖与月河历史街区（城市文化）'],['嘉兴粽子','乌镇红烧羊肉','酱鸭'],'古镇节假日客流较大，建议住一晚体验夜景。','浙江文旅','https://ct.zj.gov.cn/')],
'安徽': [('黄山',['黄山风景区（名山云海）','宏村（徽派古村）','西递（古村落）'],['臭鳜鱼','毛豆腐','黄山烧饼'],'门票和索道需预约，雨雪天注意封闭信息。','黄山文旅','https://www.huangshan.gov.cn/'),('合肥',['三河古镇（古镇水乡）','包公园（历史文化）','安徽博物院（地方文明）'],['三河米饺','肥东老母鸡','李鸿章大杂烩'],'博物馆和热门展览注意预约。','安徽文旅','https://ct.ah.gov.cn/'),('池州—九华山',['九华山（佛教名山）','杏花村（诗酒文化）','牯牛降（山地生态）'],['九华素斋','池州小粑','臭鳜鱼'],'旺季需预约，宗教场所注意礼仪。','安徽文旅','https://ct.ah.gov.cn/')],
'福建': [('厦门',['鼓浪屿（世界文化遗产）','环岛路（海滨风光）','集美学村（建筑与教育文化）'],['沙茶面','海蛎煎','花生汤'],'鼓浪屿船票和厦大参观需预约。','福建文旅','https://wlt.fujian.gov.cn/'),('福州',['三坊七巷（历史街区）','鼓山（山水与古刹）','福建博物院（地方文化）'],['福州鱼丸','肉燕','佛跳墙'],'三坊七巷适合夜游，鼓山登山注意天气。','福建文旅','https://wlt.fujian.gov.cn/'),('泉州',['开元寺（古城地标）','清源山（自然与宗教）','泉州海外交通史博物馆（海丝文化）'],['牛肉羹','肉粽','土笋冻'],'古城步行注意宗教场所着装和礼仪。','泉州文旅','https://wlj.quanzhou.gov.cn/')],
'江西': [('南昌',['滕王阁（江南名楼）','八一广场（城市记忆）','万寿宫历史文化街区（地方文化）'],['南昌拌粉','瓦罐汤','白糖糕'],'滕王阁夜游和节假日需提前购票。','江西文旅','https://dct.jiangxi.gov.cn/'),('景德镇',['中国陶瓷博物馆（陶瓷文化）','古窑民俗博览区（制瓷技艺）','陶溪川（文创街区）'],['碱水粑','饺子粑','冷粉'],'博物馆闭馆日需核对，陶溪川夜间市集较适合。','江西文旅','https://dct.jiangxi.gov.cn/'),('上饶—婺源三清山',['三清山（花岗岩山岳）','篁岭（晒秋古村）','望仙谷（山谷夜游）'],['婺源荷包鲤','粉蒸肉','清明粿'],'旺季需预约，山地天气变化快。','江西文旅','https://dct.jiangxi.gov.cn/')],
'山东': [('青岛',['栈桥（滨海地标）','八大关（近代建筑）','崂山（山海景观）'],['海鲜','鲅鱼水饺','辣炒蛤蜊'],'崂山和啤酒博物馆关注预约，夏季海滨客流大。','青岛文旅','https://whlyj.qingdao.gov.cn/'),('济南',['趵突泉（泉水地标）','大明湖（城市山水）','千佛山（山林与石刻）'],['甜沫','九转大肠','油旋'],'泉水景区适合春秋，博物馆按公告预约。','山东文旅','https://whhly.shandong.gov.cn/'),('烟台',['蓬莱阁（海滨名楼）','张裕酒文化博物馆（葡萄酒文化）','养马岛（海岛风光）'],['蓬莱小面','鲅鱼水饺','海肠捞饭'],'养马岛和蓬莱夏季客流大，注意海风。','山东文旅','https://whhly.shandong.gov.cn/')],
'河南': [('郑州',['河南博物院（中原文明）','二七纪念塔（城市地标）','少林寺（禅武文化）'],['烩面','胡辣汤','灌汤包'],'博物院和少林寺按官网公告预约。','河南文旅','https://wglj.henan.gov.cn/'),('洛阳',['龙门石窟（石窟艺术）','白马寺（佛教古刹）','隋唐洛阳城（古都夜游）'],['洛阳水席','牛肉汤','牡丹饼'],'龙门石窟和牡丹季客流较大，提前购票。','河南文旅','https://wglj.henan.gov.cn/'),('开封',['清明上河园（宋文化演艺）','开封府（古城文化）','铁塔公园（古建地标）'],['灌汤包','桶子鸡','花生糕'],'夜游演艺项目提前确认场次。','河南文旅','https://wglj.henan.gov.cn/')],
'湖北': [('武汉',['黄鹤楼（江城地标）','东湖风景区（城市山水）','湖北省博物馆（楚文化）'],['热干面','三鲜豆皮','排骨藕汤'],'黄鹤楼和省博需预约，春秋舒适。','湖北文旅','https://wlt.hubei.gov.cn/'),('宜昌',['三峡大坝（工程地标）','三峡人家（峡江风光）','清江画廊（山水游船）'],['萝卜饺子','凉虾','清江鱼'],'景区常需实名预约，夏季峡江水景好。','湖北文旅','https://wlt.hubei.gov.cn/'),('恩施',['恩施大峡谷（峡谷地貌）','梭布垭石林（喀斯特石林）','土家女儿城（民族文化）'],['合渣','土家腊肉','油茶汤'],'山地步道较多，雨季注意防滑。','湖北文旅','https://wlt.hubei.gov.cn/')],
'湖南': [('长沙',['橘子洲（城市洲岛）','岳麓山与岳麓书院（湖湘文化）','湖南博物院（马王堆文物）'],['长沙臭豆腐','糖油粑粑','长沙米粉'],'博物院需预约，橘子洲节假日客流大。','湖南文旅','https://whhlyt.hunan.gov.cn/'),('张家界',['武陵源（峰林景观）','天门山（山岳与玻璃栈道）','张家界大峡谷（峡谷景观）'],['土家三下锅','腊肉','葛根粉'],'门票和索道建议提前预约，冬季部分山路结冰。','湖南文旅','https://whhlyt.hunan.gov.cn/'),('湘西凤凰',['凤凰古城（古城夜景）','沱江泛舟（水乡体验）','南方长城（边地历史）'],['血粑鸭','酸鱼','苗家酸汤'],'夜游和泛舟按季节、天气调整。','湖南文旅','https://whhlyt.hunan.gov.cn/')],
'广东': [('广州',['广州塔（城市地标）','陈家祠（岭南建筑）','沙面—永庆坊（历史街区）'],['广式早茶','烧鹅','艇仔粥'],'广州塔和博物馆建议预约，夏季炎热多雨。','广东文旅','https://whly.gd.gov.cn/'),('深圳',['世界之窗（主题景观）','莲花山公园（城市景观）','大鹏所城（海防古城）'],['光明乳鸽','沙井蚝','客家酿豆腐'],'主题公园需预约购票，海滨夏秋注意台风。','广东文旅','https://whly.gd.gov.cn/'),('珠海',['长隆海洋王国（主题乐园）','情侣路（滨海城市）','东澳岛（海岛度假）'],['横琴蚝','斗门重壳蟹','珠海白蕉海鲈'],'长隆按日期购票，海岛受船班和天气影响。','广东文旅','https://whly.gd.gov.cn/')],
'广西壮族自治区': [('桂林',['漓江游船（山水名片）','象鼻山（城市地标）','两江四湖（夜游水系）'],['桂林米粉','阳朔啤酒鱼','荔浦芋扣肉'],'船票按航期预约，汛期关注水位。','广西文旅','https://wlt.gxzf.gov.cn/'),('南宁',['青秀山（城市山林）','广西民族博物馆（民族文化）','三街两巷（老城街区）'],['老友粉','卷筒粉','柠檬鸭'],'景区和博物馆按公告预约，夏季注意防暑。','广西文旅','https://wlt.gxzf.gov.cn/'),('北海',['银滩（滨海度假）','涠洲岛（火山海岛）','北海老街（骑楼街区）'],['北海海鲜','虾饼','沙虫'],'涠洲岛船票需提前订，台风季关注停航。','广西文旅','https://wlt.gxzf.gov.cn/')],
'海南': [('三亚',['亚龙湾（滨海度假）','蜈支洲岛（海岛活动）','南山文化旅游区（海洋与佛教文化）'],['海南鸡饭','海南四角豆','三亚海鲜'],'船班受天气影响，海岛景区建议预约。','海南文旅','https://lwt.hainan.gov.cn/'),('海口',['骑楼老街（南洋建筑）','雷琼火山群（地质景观）','假日海滩（城市海滨）'],['海南粉','文昌鸡','加积鸭'],'户外注意防晒，夏秋关注强降雨。','海南文旅','https://lwt.hainan.gov.cn/'),('万宁',['石梅湾（海湾风光）','日月湾（冲浪胜地）','兴隆热带植物园（热带生态）'],['东山羊','和乐蟹','兴隆咖啡'],'冲浪季多在秋冬至春季，海况变化时听从教练安排。','海南文旅','https://lwt.hainan.gov.cn/')],
'重庆': [('重庆主城',['洪崖洞（山城夜景）','长江索道（城市交通体验）','磁器口古镇（老城街区）'],['重庆火锅','小面','酸辣粉'],'洪崖洞错峰夜游，索道和热门场馆提前预约。','重庆文旅','https://whlyw.cq.gov.cn/'),('武隆',['天生三桥（喀斯特天坑）','仙女山（高山草原）','芙蓉洞（溶洞景观）'],['碗碗羊肉','羊角豆干','苕粉'],'景区分散，冬季仙女山可能降雪。','重庆文旅','https://whlyw.cq.gov.cn/'),('大足',['大足石刻宝顶山（石窟艺术）','北山石刻（历史雕刻）','龙水湖（湖区度假）'],['大足冬菜','邮亭鲫鱼','熨斗糕'],'石刻景区预约，避免触摸文物。','重庆文旅','https://whlyw.cq.gov.cn/')],
'四川': [('成都',['大熊猫繁育研究基地（熊猫科普）','武侯祠—锦里（三国文化）','都江堰—青城山（水利与道教）'],['四川火锅','担担面','钟水饺'],'熊猫基地实名预约，青城山雨季防滑。','四川文旅','https://wlt.sc.gov.cn/'),('九寨沟',['九寨沟景区（高山湖泊）','黄龙景区（彩池钙华）','藏寨或神仙池（藏区风光）'],['牦牛肉','酥油茶','青稞饼'],'九寨沟和黄龙需预约，高海拔区域关注天气。','四川文旅','https://wlt.sc.gov.cn/'),('乐山—峨眉山',['乐山大佛（石刻地标）','峨眉山（佛教名山）','报国寺（山地寺院）'],['跷脚牛肉','甜皮鸭','乐山豆腐脑'],'索道和观光车按季节调度。','四川文旅','https://wlt.sc.gov.cn/')],
'贵州': [('贵阳',['黔灵山公园（城市山林）','甲秀楼（城市地标）','青岩古镇（古镇文化）'],['丝娃娃','肠旺面','酸汤鱼'],'古镇节假日客流较大，夏季午后多雷雨。','贵州文旅','https://whhly.guizhou.gov.cn/'),('安顺',['黄果树瀑布（瀑布地标）','龙宫（溶洞水景）','天龙屯堡（明代屯堡文化）'],['安顺裹卷','油炸粑','腊肉香肠'],'黄果树和龙宫实名预约，汛期步道湿滑。','贵州文旅','https://whhly.guizhou.gov.cn/'),('黔东南—西江',['西江千户苗寨（苗族村寨）','肇兴侗寨（侗族建筑）','镇远古城（古城水乡）'],['酸汤鱼','糯米饭','苗家腊肉'],'节庆季客流集中，尊重当地礼俗。','贵州文旅','https://whhly.guizhou.gov.cn/')],
'云南': [('昆明',['石林（喀斯特地貌）','滇池—西山（城市山水）','云南省博物馆（民族与地方文化）'],['过桥米线','汽锅鸡','鲜花饼'],'景区和博物馆按公告预约，冬季早晚温差大。','云南文旅','https://dct.yn.gov.cn/'),('丽江',['丽江古城（世界遗产）','玉龙雪山—蓝月谷（雪山景观）','束河古镇（纳西古镇）'],['丽江粑粑','纳西火锅','鸡豆凉粉'],'玉龙雪山索道票需提前预约，高海拔注意保暖。','云南文旅','https://dct.yn.gov.cn/'),('大理',['洱海（高原湖泊）','苍山（山岳景观）','崇圣寺三塔—大理古城（历史文化）'],['喜洲粑粑','乳扇','砂锅鱼'],'环洱海注意风雨，苍山索道按天气开放。','云南文旅','https://dct.yn.gov.cn/')],
'西藏自治区': [('拉萨',['布达拉宫（藏地地标）','大昭寺—八廓街（宗教与老城）','色拉寺（藏传佛教文化）'],['藏面','糌粑','酥油茶'],'布达拉宫预约严格，初到高原安排适应时间。','西藏文旅','https://wlt.xizang.gov.cn/'),('林芝',['巴松措（高原湖泊）','雅鲁藏布大峡谷（峡谷景观）','鲁朗林海（森林与雪山）'],['石锅鸡','藏香猪','青稞酒'],'桃花季客流集中，高原道路受天气影响。','西藏文旅','https://wlt.xizang.gov.cn/')],
'陕西': [('西安',['秦始皇帝陵博物院（兵马俑）','西安城墙（古城防御）','大雁塔—大唐不夜城（唐文化夜游）'],['肉夹馍','羊肉泡馍','凉皮'],'兵马俑和陕西历史博物馆需预约，夜游错峰。','陕西文旅','https://wlt.shaanxi.gov.cn/'),('延安',['延安革命纪念馆（红色文化）','宝塔山（城市地标）','杨家岭革命旧址（革命历史）'],['洋芋擦擦','延安羊肉','陕北大枣'],'纪念馆按公告预约，夏季日照强。','陕西文旅','https://wlt.shaanxi.gov.cn/'),('华山',['华山主峰区（险峻山岳）','西岳庙（历史建筑）','玉泉院（登山古道）'],['大刀面','羊肉泡馍','华山凉粉'],'索道和进山票需预约，雨雪天关注封闭公告。','陕西文旅','https://wlt.shaanxi.gov.cn/')],
'甘肃': [('兰州',['甘肃省博物馆（丝路文物）','黄河母亲—中山桥（城市地标）','白塔山（黄河山城景观）'],['兰州牛肉面','酿皮','甜醅子'],'博物馆按公告预约，昼夜温差明显。','甘肃文旅','https://wlt.gansu.gov.cn/'),('敦煌',['莫高窟（世界遗产）','鸣沙山月牙泉（沙漠绿洲）','阳关或玉门关（丝路关隘）'],['驴肉黄面','杏皮水','敦煌烤全羊'],'莫高窟实名预约，旺季提前订，沙漠昼夜温差大。','甘肃文旅','https://wlt.gansu.gov.cn/'),('张掖',['七彩丹霞（地貌景观）','马蹄寺（石窟与山岳）','大佛寺（古建佛教）'],['搓鱼子','牛肉小饭','臊子面'],'丹霞日落时段客流集中，山路注意防滑。','甘肃文旅','https://wlt.gansu.gov.cn/')],
'青海': [('西宁—塔尔寺',['塔尔寺（藏传佛教寺院）','青海省博物馆（高原文化）','东关清真大寺（宗教建筑）'],['手抓羊肉','酿皮','牦牛酸奶'],'注意宗教礼仪，高原地区缓行。','青海文旅','https://whlyt.qinghai.gov.cn/'),('青海湖',['二郎剑景区（湖泊风光）','黑马河（湖畔日出）','环湖草原（高原生态）'],['青海土火锅','炕锅羊肉','酸奶'],'季节性点位以公告为准，湖区风大防晒。','青海文旅','https://whlyt.qinghai.gov.cn/'),('茶卡盐湖',['茶卡盐湖（盐湖倒影）','翡翠湖（盐湖景观）','乌兰茶卡小镇周边（高原线路）'],['牦牛肉','酸奶','手抓羊肉'],'开放受天气和环保安排影响，建议穿防滑鞋。','青海文旅','https://whlyt.qinghai.gov.cn/')],
'宁夏回族自治区': [('银川—中卫沙坡头',['西夏王陵（西夏文明）','贺兰山岩画（岩画遗存）','沙坡头（沙漠与黄河）'],['手抓羊肉','八宝茶','羊杂碎'],'景区按公告预约，沙漠活动注意防晒和安全。','宁夏文旅','https://whhlyt.nx.gov.cn/')],
'新疆维吾尔自治区': [('乌鲁木齐',['天山天池（高山湖泊）','新疆维吾尔自治区博物馆（新疆历史）','国际大巴扎（民族街区）'],['烤全羊','抓饭','馕'],'天池受天气和交通影响，博物馆按公告预约。','新疆文旅','https://wlt.xinjiang.gov.cn/'),('伊犁',['那拉提草原（草原风光）','赛里木湖（高原湖泊）','喀拉峻草原—果子沟（山地草原）'],['烤羊肉串','熏马肉','伊犁马奶酒'],'草原和湖区季节性明显，夏季旺季提前订交通和住宿。','新疆文旅','https://wlt.xinjiang.gov.cn/'),('喀什',['喀什古城（历史街区）','艾提尕尔清真寺（宗教建筑）','喀拉库里湖或帕米尔高原（高原风光）'],['烤包子','缸子肉','抓饭'],'高原线路关注道路政策，尊重宗教场所规定。','新疆文旅','https://wlt.xinjiang.gov.cn/')],
}

F = [
('韩国',['景福宫（王宫文化）','北村韩屋村（传统街区）','汉拏山国家公园（火山自然）'],['韩式烤肉','拌饭','辣炒年糕'],'北村为居民区，注意安静，王宫开放日出发前核对。','VisitKorea','https://english.visitkorea.or.kr/'),
('日本',['浅草寺与雷门（东京地标）','伏见稻荷大社（千本鸟居）','大阪道顿堀（城市夜食街区）'],['寿司','拉面','天妇罗'],'热门寺社和展馆适合预约，樱花与红叶季客流大。','JNTO','https://www.japan.travel/en/'),
('美国',['自由女神像（纽约地标）','大峡谷国家公园（峡谷地貌）','黄石国家公园（火山与野生动物）'],['汉堡','美式烧烤','蛤蜊浓汤'],'国家公园车程远，查看预约和入园政策。','NPS','https://www.nps.gov/'),
('泰国',['曼谷大皇宫与玉佛寺（王室与宗教）','郑王庙（湄南河地标）','清迈素贴山双龙寺（北部寺庙）'],['冬阴功','泰式炒河粉','芒果糯米饭'],'寺庙遮肩过膝，避开正午高温。','Tourism Thailand','https://www.tourismthailand.org/'),
('澳大利亚',['悉尼歌剧院与海港大桥（城市地标）','大堡礁（海洋生态）','乌鲁鲁（荒漠地标）'],['肉派','巴甫洛娃','澳洲海鲜'],'海洋和荒漠行程看天气并提前预订。','Australia.com','https://www.australia.com/'),
('新加坡',['滨海湾花园（城市园林）','鱼尾狮公园（城市地标）','圣淘沙（综合度假区）'],['海南鸡饭','叻沙','辣椒螃蟹'],'高温多雨，室内外景点搭配。','Singapore Tourism Board','https://www.visitsingapore.com/'),
('马来西亚',['吉隆坡双子塔（城市地标）','黑风洞（宗教与石灰岩洞穴）','槟城乔治市（世界遗产街区）'],['椰浆饭','炒粿条','沙嗲'],'黑风洞有272级台阶，宗教场所注意着装。','Tourism Malaysia','https://www.malaysia.travel/'),
('意大利',['罗马斗兽场与古罗马广场（古罗马遗址）','佛罗伦萨圣母百花大教堂（文艺复兴）','威尼斯圣马可广场（水城地标）'],['那不勒斯披萨','意面','意式冰淇淋'],'斗兽场和热门博物馆需预约时段。','Italia.it','https://www.italia.it/en'),
('越南',['河内老城区与还剑湖（城市文化）','下龙湾（海湾游船）','会安古镇（世界遗产）'],['越南河粉','法棍三明治','烤肉米线'],'游船受天气影响，秋春较适合。','Vietnam Tourism','https://vietnam.travel/'),
('印度尼西亚',['巴厘岛乌鲁瓦图寺与乌布（海岛文化）','婆罗浮屠（佛教遗址）','科莫多国家公园（海岛生态）'],['印尼炒饭','仁当','沙嗲'],'寺庙穿纱笼或得体服装，船期看天气。','Indonesia Travel','https://www.indonesia.travel/gb/en'),
('加拿大',['班夫国家公园路易斯湖（山湖景观）','尼亚加拉瀑布（自然奇观）','温哥华斯坦利公园（城市自然）'],['肉汁奶酪薯条','蒙特利尔熏肉三明治','枫糖甜品'],'国家公园旺季住宿和停车提前预订。','Parks Canada','https://parks.canada.ca/'),
('菲律宾',['长滩岛白沙滩（海岛度假）','巴拉望爱妮岛（海湾与岛礁）','薄荷岛巧克力山（地貌景观）'],['阿斗波','酸汤','烤乳猪'],'海岛船班受风浪影响，雨季留机动时间。','Philippines Travel','https://philippines.travel/'),
('英国',['伦敦塔与大英博物馆（历史与馆藏）','爱丁堡城堡（城市历史）','巨石阵（史前遗址）'],['炸鱼薯条','周日烤肉','英式早餐'],'热门展馆和城堡提前购票，天气多变备雨具。','VisitBritain','https://www.visitbritain.com/en'),
('西班牙',['巴塞罗那圣家堂（建筑地标）','格拉纳达阿尔罕布拉宫（宫殿园林）','塞维利亚王宫（历史建筑）'],['海鲜饭','Tapas','伊比利亚火腿'],'圣家堂和阿尔罕布拉宫需预约时段。','Spain.info','https://www.spain.info/en/'),
('老挝',['琅勃拉邦古城与香通寺（古城宗教文化）','关西瀑布（自然景观）','万象塔銮（国家地标）'],['laap酸肉','糯米饭','青木瓜沙拉'],'雨季瀑布水量和道路状况变化。','Tourism Laos','https://www.tourismlaos.org/'),
('俄罗斯',['莫斯科红场与克里姆林宫（国家地标）','圣彼得堡冬宫（世界级博物馆）','彼得宫（宫殿园林）'],['pelmeni俄式饺子','blini薄饼','牛肉斯特罗加诺夫'],'签证、支付和开放政策出发前核对。','Russia Travel','https://russia.travel/'),
('德国',['柏林勃兰登堡门与博物馆岛（历史与博物馆）','新天鹅堡（城堡地标）','科隆大教堂（哥特式建筑）'],['德式香肠','椒盐脆饼','咖喱香肠'],'新天鹅堡采用时段票，铁路行程留缓冲。','Germany Travel','https://www.germany.travel/en/home.html'),
('阿联酋',['迪拜哈利法塔（城市地标）','谢赫扎耶德大清真寺（宗教建筑）','卢浮宫阿布扎比（艺术博物馆）'],['machboos香料饭','harees','luqaimat'],'清真寺注意着装，夏季户外活动安排在早晚。','Visit Dubai','https://www.visitdubai.com/en/'),
]


def set_font(run, size=8.5, bold=False, color=DARK):
    run.font.name='Noto Serif SC'; run._element.rPr.rFonts.set(qn('w:eastAsia'),'Noto Serif SC')
    run.font.size=Pt(size); run.bold=bold; run.font.color.rgb=RGBColor.from_string(color)


def set_cell_shading(cell, fill):
    tcPr=cell._tc.get_or_add_tcPr(); shd=tcPr.find(qn('w:shd'))
    if shd is None: shd=OxmlElement('w:shd'); tcPr.append(shd)
    shd.set(qn('w:fill'),fill)

def set_border(cell):
    tcPr=cell._tc.get_or_add_tcPr(); borders=tcPr.first_child_found_in('w:tcBorders')
    if borders is None: borders=OxmlElement('w:tcBorders'); tcPr.append(borders)
    for edge in ['top','bottom','left','right']:
        e=borders.find(qn('w:'+edge))
        if e is None: e=OxmlElement('w:'+edge); borders.append(e)
        e.set(qn('w:val'),'single'); e.set(qn('w:sz'),'4'); e.set(qn('w:color'),GRAY)

def set_margins(cell):
    tcPr=cell._tc.get_or_add_tcPr(); mar=tcPr.first_child_found_in('w:tcMar')
    if mar is None: mar=OxmlElement('w:tcMar'); tcPr.append(mar)
    for side,val in [('top',60),('start',80),('bottom',60),('end',80)]:
        node=mar.find(qn('w:'+side))
        if node is None: node=OxmlElement('w:'+side); mar.append(node)
        node.set(qn('w:w'),str(val)); node.set(qn('w:type'),'dxa')

def repeat_header(row):
    trPr=row._tr.get_or_add_trPr(); el=OxmlElement('w:tblHeader'); el.set(qn('w:val'),'true'); trPr.append(el)

def set_cell(cell, text, size=8.4, bold=False, color=DARK):
    cell.text=''; p=cell.paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.0
    for idx,line in enumerate(text.split('\n')):
        if idx: p.add_run().add_break()
        r=p.add_run(line); set_font(r,size,bold,color)
    cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP; set_margins(cell); set_border(cell)

def add_link(p,text,url,size=8.4):
    rid=p.part.relate_to(url,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True)
    h=OxmlElement('w:hyperlink'); h.set(qn('r:id'),rid)
    rr=OxmlElement('w:r'); rp=OxmlElement('w:rPr')
    c=OxmlElement('w:color'); c.set(qn('w:val'),'0563C1'); rp.append(c)
    u=OxmlElement('w:u'); u.set(qn('w:val'),'single'); rp.append(u)
    sz=OxmlElement('w:sz'); sz.set(qn('w:val'),str(int(size*2))); rp.append(sz)
    rf=OxmlElement('w:rFonts'); rf.set(qn('w:eastAsia'),'Noto Serif SC'); rf.set(qn('w:ascii'),'Times New Roman'); rf.set(qn('w:hAnsi'),'Times New Roman'); rp.append(rf)
    rr.append(rp); t=OxmlElement('w:t'); t.text=text; rr.append(t); h.append(rr); p._p.append(h)

def source_cell(cell, source_name, url):
    cell.text=''; p=cell.paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.0
    add_link(p,source_name,url,8.1)
    r=p.add_run(); r.add_break()
    add_link(p,'独立平台核验入口','https://www.trip.com/',8.1)
    cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP; set_margins(cell); set_border(cell)

def add_heading(doc, text, level=2):
    p=doc.add_paragraph(style=f'Heading {level}')
    p.paragraph_format.space_before=Pt(7); p.paragraph_format.space_after=Pt(4); p.paragraph_format.keep_with_next=True
    r=p.add_run(text); set_font(r,12.5 if level==2 else 15,bold=True)
    return p

def add_detail_table(doc, rows):
    table=doc.add_table(rows=1, cols=4); table.alignment=WD_TABLE_ALIGNMENT.CENTER; table.style='Table Grid'
    headers=['地点','必打卡景点（3个）','当地美食（3种）','提示与来源']
    for c,h in zip(table.rows[0].cells,headers):
        set_cell(c,h,8.5,True,'FFFFFF'); set_cell_shading(c,BLUE)
    repeat_header(table.rows[0])
    for loc,attrs,foods,tip,sname,url in rows:
        cells=table.add_row().cells
        set_cell(cells[0],loc,8.5,True)
        set_cell(cells[1],'\n'.join(f'{i+1}. {a}' for i,a in enumerate(attrs)),8.0)
        set_cell(cells[2],'\n'.join(f'{i+1}. {f}' for i,f in enumerate(foods)),8.0)
        cells[3].text=''; p=cells[3].paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.0
        r=p.add_run(tip); set_font(r,8.0)
        r=p.add_run(); r.add_break()
        add_link(p,sname,url,8.0)
        r=p.add_run(); r.add_break(); add_link(p,'独立平台核验入口','https://www.trip.com/',8.0)
        cells[3].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP; set_margins(cells[3]); set_border(cells[3])
        for c in cells[:3]: set_border(c); set_margins(c)
        if len(table.rows)%2==0:
            for c in cells: set_cell_shading(c,LIGHT)
    widths=[Mm(34),Mm(92),Mm(62),Mm(75)]
    for row in table.rows:
        for cell,w in zip(row.cells,widths): cell.width=w
    return table

def add_foreign_table(doc, rows):
    table=doc.add_table(rows=1,cols=4); table.style='Table Grid'; table.alignment=WD_TABLE_ALIGNMENT.CENTER
    for c,h in zip(table.rows[0].cells,['国家或地区','必打卡景点（3个）','当地美食（3种）','提示与来源']):
        set_cell(c,h,8.5,True,'FFFFFF'); set_cell_shading(c,BLUE)
    repeat_header(table.rows[0])
    for loc,attrs,foods,tip,sname,url in rows:
        cells=table.add_row().cells
        set_cell(cells[0],loc,8.5,True)
        set_cell(cells[1],'\n'.join(f'{i+1}. {a}' for i,a in enumerate(attrs)),8.0)
        set_cell(cells[2],'\n'.join(f'{i+1}. {f}' for i,f in enumerate(foods)),8.0)
        cells[3].text=''; p=cells[3].paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.0
        r=p.add_run(tip); set_font(r,8.0); r=p.add_run(); r.add_break(); add_link(p,sname,url,8.0); r=p.add_run(); r.add_break(); add_link(p,'独立平台核验入口','https://www.trip.com/',8.0)
        cells[3].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP; set_margins(cells[3]); set_border(cells[3])
        for c in cells[:3]: set_margins(c); set_border(c)
        if len(table.rows)%2==0:
            for c in cells: set_cell_shading(c,LIGHT)
    widths=[Mm(34),Mm(92),Mm(62),Mm(75)]
    for row in table.rows:
        for cell,w in zip(row.cells,widths): cell.width=w
    return table

# Load the current list and append the detailed phase
doc=Document(BASE)
doc.add_page_break()
p=doc.add_paragraph(); r=p.add_run('五、景点与美食详情'); set_font(r,15,True); p.paragraph_format.space_after=Pt(4)
p=doc.add_paragraph(); r=p.add_run('本阶段按协议为每个地点先提供3个核心景点和3种代表性美食。景点和美食均附预约、季节或文化提示，正式发布前仍应以官方公告为准。'); set_font(r,9.5); p.paragraph_format.space_after=Pt(8)
for province, rows in D.items():
    add_heading(doc, province, 2)
    add_detail_table(doc, rows)

add_heading(doc, '六、国外国家或地区详情', 1)
p=doc.add_paragraph(); r=p.add_run('海外景点和美食使用各国官方旅游局、国家公园或博物馆入口作为主来源，并保留平台入口用于可获得性核验。'); set_font(r,9.5); p.paragraph_format.space_after=Pt(6)
add_foreign_table(doc, F)

# final source and limitations note
add_heading(doc, '七、核验说明', 1)
for text in [
    '本版采用地点级官方来源包和独立平台核验入口。涉及预约、开放时间、船班、索道、签证、支付和安全政策时，出行前需要再次查看官方公告。',
    '个别复合地点包含一条旅游环线，例如银川—中卫沙坡头、青海湖环线和上饶—婺源三清山。后续可继续拆分为城市或景区级记录。',
    '澳大利亚等国家的食物名称按中国游客易理解的菜品类别表达，后续可补充当地语言名称、价格区间和过敏原提示。'
]:
    p=doc.add_paragraph(style='List Bullet'); r=p.add_run(text); set_font(r,9.0); p.paragraph_format.space_after=Pt(3)

# Set newly created style fonts and save
for sn in ['Normal','Body Text','Title','Heading 1','Heading 2']:
    if sn in doc.styles:
        st=doc.styles[sn]; st.font.name='Noto Serif SC'; st._element.rPr.rFonts.set(qn('w:eastAsia'),'Noto Serif SC')

doc.save(OUT)
# ensure all XML font declarations point to the renderable Chinese font
TMP=OUT+'.tmp'
with zipfile.ZipFile(OUT,'r') as zin, zipfile.ZipFile(TMP,'w',zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        data=zin.read(item.filename)
        if item.filename.endswith('.xml') or item.filename.endswith('.rels'):
            try:
                data=data.decode('utf-8').replace('Hiragino Sans GB','Noto Serif SC').replace('STHeiti SC','Noto Serif SC').encode('utf-8')
            except UnicodeDecodeError: pass
        zout.writestr(item,data)
os.replace(TMP,OUT)
print(OUT)
print('domestic locations',sum(len(v) for v in D.values()),'foreign',len(F))
