// ルミテリア：🚫 さくしゃに とめられた たんまつは、ほかの ページでは あそべない（world.html で いけんばこ・さくしゃと チャット・おやの せってい だけ つかえる）
(function () { try { if (localStorage.getItem("lumi-ban") === "1" && !/\/world\.html$/.test(location.pathname)) location.replace("world.html"); } catch (e) {} })();
