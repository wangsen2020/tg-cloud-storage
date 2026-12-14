# TGCloud 商店图片

八种语言的 screenshot.jpg 分别上传到对应商店语言的 Localised screenshots。所有图片均为 1280 × 800 JPEG。全局截图留空，防止每个语言页面追加同一张其他语言截图。

global/tile.jpg 为 440 × 280，global/marquee.jpg 为 1400 × 560。二者属于商店的全局图片，只有品牌、文件格式和图形。Chrome Web Store 不支持将它们逐语言配置。

poster.html 和 copy.json 是可编辑源。用本地静态服务器打开 poster.html，在浏览器调用 render(locale, 'screenshot')，以 1280 × 800 导出 JPEG。ui 目录包含实际插件界面的测试数据截图。西班牙语、阿拉伯语、印地语使用英文插件界面，并以本地语言图注说明。

global.html 是共用图片源。默认页面为 1400 × 560。给 body 添加 tile 类并将视口设为 440 × 280，可导出小宣传图。

截图使用独立浏览器环境和演示文件，不包含用户的聊天、Bot Token 或私人文件。本轮不修改插件安装包，继续使用 0.11.0。

本轮已撤回原审核，更新图片后重新送审成功，保持审核通过后自动发布。verification.json 保存了 Google 图片地址、尺寸和像素比对结果。
