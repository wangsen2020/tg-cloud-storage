# TGCloud 商店本地化选词记录

2026-12-14 · 观察 Google 自动补全，按地区和语言查询。原始结果及请求 URL 见 [suggestions.json](./suggestions.json)。返回顺序不等于自然搜索排名或月搜索量。

|地区|查询种子|自动补全中的实际表达|投放位置与取舍|参考页面|
|---|---|---|---|---|
|印尼|penyimpanan cloud|penyimpanan cloud gratis|标题及详细描述首段，说明可把文档和视频保存到个人频道|[印尼语应用场景](https://rizalconsulting.id/blog/tutorial-it/telegram-drive-alternatif-google-drive-gratis)|
|巴西|armazenamento em nuvem / telegram como nuvem|armazenamento em nuvem grátis / usar telegram como nuvem|标题采用品类词，正文补足冠词 usar o Telegram como nuvem|[巴西葡语用法](https://dotes.com.br/armazenamento-nuvem-gratis/)|
|俄罗斯|облачное хранилище / телеграм как облако|облачное хранилище бесплатно / использовать телеграм как облако|标题采用形容词形式 Бесплатное облачное хранилище，正文保留 Telegram 拼写|[俄语词形参考](https://domain.goserp.ru/cloud.ttk.ru/)|

三个市场均暂列为有查询提示的候选词。Google Trends 过去 12 个月印尼序列稀疏，巴西、俄罗斯未取得可用对比序列。未验证 30 天或 7 天上升趋势。Semrush 需要登录，未获得三国可比月量、自然流量增长、搜索结果竞争度、付费或商店转化证据。没有将外部搜索建议解释为 Chrome 商店搜索量。

简介突出一键保存与文件夹管理。排除指定 TB 容量、免注册、无限容量及竞品品牌词。遵循 [Chrome Web Store 商店详情规范](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements)。

## 0.11.0 交付核验

- TGCloud-0.11.0.zip 根目录包含 manifest.json，公钥对应扩展 okalilfakkdecbfnginggkbgnobdkgbe。SHA-256 为 73e95303834d34ff40e9b331dc2095944662fe317f45ba99e708fef779a6805c。
- 在开发者看板重新打开草稿，核对 8 份标题、简介、长描述及原有截图。简介长度分别为 en 116、zh_CN 40、id 116、pt_BR 122、ru 112、es 111、ar 98、hi 106。西班牙语、阿拉伯语和印地语环境使用英文界面。
- 商店网站关联保留 goodexts.com、产品页和 GitHub Issues。未变更所有权。
- 28 个相关测试通过。独立 Chromium 测试环境检查了 5 种语言的弹窗、配置向导、网盘、设置、指南和网页保存按钮。未在这次本地化验收中重新上传真实用户文件。


## 2026-12-14 图片更正

0.11.0 的原送审稿共用中文截图。用户授权撤回审核并更换图片。本轮为八种商店语言分别提供本地化截图，共用宣传图使用语言中立的品牌及文件图形。官网产品页与博客示例也按实际界面语言切换。素材源及导出图见 [store-art](../store-art/README.md)。
