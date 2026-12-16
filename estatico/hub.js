/* Academic & Career Hub: busca e filtros no navegador.
   Os controles nascem com "hidden" e só aparecem quando este script roda: sem JavaScript, nada fica
   na tela fingindo funcionar. A busca lê dados/hub.json (dentro do portfólio), gerado junto com o site. */
(function () {
  "use strict";
  var semAcento = function (t) {
    return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  };

  /* Filtro de listas: botões de categoria (data-cats nos itens) ou campo de texto (título). */
  document.querySelectorAll("[data-filtro]").forEach(function (f) {
    var alvo = document.getElementById(f.getAttribute("data-filtro"));
    if (!alvo) return;
    f.hidden = false;
    var secoes = alvo.querySelectorAll("section");
    var atualizarSecoes = function () {
      secoes.forEach(function (s) {
        s.hidden = !s.querySelector("li:not([hidden])");
      });
    };
    if (f.hasAttribute("data-texto")) {
      var campo = f.querySelector("input");
      campo.addEventListener("input", function () {
        var q = semAcento(campo.value.trim());
        alvo.querySelectorAll("li").forEach(function (li) {
          li.hidden = q !== "" && semAcento(li.textContent).indexOf(q) === -1;
        });
        atualizarSecoes();
      });
      return;
    }
    f.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      f.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      var v = b.getAttribute("data-valor");
      alvo.querySelectorAll("li[data-cats]").forEach(function (li) {
        li.hidden = v !== "" && li.getAttribute("data-cats").split("|").indexOf(v) === -1;
      });
      atualizarSecoes();
    });
  });

  /* Página de busca. */
  var form = document.getElementById("busca");
  if (!form) return;
  var lista = document.getElementById("busca-resultados");
  var total = document.getElementById("busca-total");
  var TIPOS = ["projetos", "atividades", "cursos", "trilhas", "disciplinas", "experiencias", "documentos"];

  fetch((document.documentElement.dataset.raiz || "/") + "dados/hub.json").then(function (r) { return r.json(); }).then(function (dados) {
    var regs = dados.registros.filter(function (r) { return TIPOS.indexOf(r.entidade) !== -1 && r.pagina; });
    regs.forEach(function (r) {
      r.ano = (r.data || r.inicio || "").slice(0, 4);
      r.cats = [].concat(r.categorias || [], r.categoria ? [r.categoria] : [], r.tipo ? [r.tipo] : []);
      r.texto = semAcento([r.titulo, r.resumo, r.descricao, r.objetivo, r.cats.join(" "),
        (r.competencias_nomes || []).join(" "), r.ano, r.tipo_nome].join(" "));
    });
    var opcoes = function (nome, valores) {
      var sel = form.elements[nome];
      valores.forEach(function (v) {
        var o = document.createElement("option");
        o.value = v[0]; o.textContent = v[1]; sel.appendChild(o);
      });
    };
    var unicos = function (fn) {
      var s = {};
      regs.forEach(function (r) { [].concat(fn(r)).forEach(function (v) { if (v) s[v] = 1; }); });
      return Object.keys(s).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); });
    };
    var nomesTipo = {};
    regs.forEach(function (r) { nomesTipo[r.entidade] = r.tipo_nome; });
    opcoes("tipo", TIPOS.filter(function (t) { return nomesTipo[t]; }).map(function (t) { return [t, nomesTipo[t]]; }));
    opcoes("categoria", unicos(function (r) { return r.cats; }).map(function (v) { return [v, v]; }));
    opcoes("competencia", unicos(function (r) { return r.competencias_nomes || []; }).map(function (v) { return [v, v]; }));
    opcoes("ano", unicos(function (r) { return r.ano; }).reverse().map(function (v) { return [v, v]; }));

    var params = new URLSearchParams(location.search);
    ["q", "tipo", "categoria", "competencia", "ano"].forEach(function (k) {
      if (params.get(k)) form.elements[k].value = params.get(k);
    });

    var mostrar = function () {
      var q = semAcento(form.elements.q.value.trim()).split(/\s+/).filter(Boolean);
      var tipo = form.elements.tipo.value, cat = form.elements.categoria.value;
      var comp = form.elements.competencia.value, ano = form.elements.ano.value;
      var achados = regs.filter(function (r) {
        return (!tipo || r.entidade === tipo) && (!cat || r.cats.indexOf(cat) !== -1) &&
          (!comp || (r.competencias_nomes || []).indexOf(comp) !== -1) && (!ano || r.ano === ano) &&
          q.every(function (p) { return r.texto.indexOf(p) !== -1; });
      }).sort(function (a, b) { return (b.data || "").localeCompare(a.data || ""); });
      lista.textContent = "";
      achados.slice(0, 200).forEach(function (r) {
        var li = document.createElement("li");
        var t = document.createElement("time");
        if (r.data) { t.dateTime = r.data; t.textContent = r.data.split("-").reverse().join("/"); }
        var d = document.createElement("div");
        var h = document.createElement("h3");
        var a = document.createElement("a");
        a.href = r.pagina; a.textContent = r.titulo; h.appendChild(a); d.appendChild(h);
        var m = document.createElement("p");
        m.className = "meta";
        m.textContent = [r.tipo_nome, r.cats.join(", ")].filter(Boolean).join(", ");
        d.appendChild(m);
        li.appendChild(t); li.appendChild(d); lista.appendChild(li);
      });
      total.textContent = achados.length === 1 ? "1 resultado." : achados.length + " resultados.";
      var u = new URLSearchParams();
      ["q", "tipo", "categoria", "competencia", "ano"].forEach(function (k) { if (form.elements[k].value) u.set(k, form.elements[k].value); });
      history.replaceState(null, "", u.toString() ? "?" + u : location.pathname);
    };
    form.addEventListener("input", mostrar);
    form.addEventListener("change", mostrar);
    form.hidden = false;
    mostrar();
  }).catch(function () {
    total.textContent = "Não foi possível carregar o índice da busca.";
  });
})();
