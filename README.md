# 🥷 Subnet Ninja

**Sub-redes sem sofrimento.** Calculadora com visão binária, divisor de redes, planejador VLSM e um modo de treino com explicação passo a passo. Também tem um desafio cronometrado de 60 segundos para você ficar rápido de verdade.

Feito em JavaScript puro, sem nenhuma dependência e sem build. Funciona offline.

🔗 **Demo:** https://gabrieldlara22.github.io/subnet-ninja/

![Calculadora](docs/calculadora.jpg)

## O que tem

| Aba | O que faz |
| --- | --- |
| 🧮 **Calculadora** | Aceita `192.168.1.10/24` ou `192.168.1.10 255.255.255.0` e mostra rede, broadcast, faixa, hosts, máscara, wildcard, classe e se o endereço é privado ou especial. Os bits aparecem em binário, com rede e host em cores diferentes. |
| ✂️ **Dividir** | Quebra uma rede em sub-redes de prefixo fixo, como uma /24 em quatro /26. |
| 🏢 **VLSM** | Você informa os setores e quantos hosts cada um precisa. O planejador aloca do maior para o menor, sem sobreposição, e mostra a sobra e uma barra do espaço usado. |
| 🥷 **Treino** | Dez tipos de pergunta em três níveis. Todo erro vem com a explicação pelo método do bloco. |
| ⏱️ **Desafio 60s** | Responda o máximo que puder. O combo multiplica os pontos, o recorde fica salvo e, no fim, você revisa cada erro. |

![VLSM](docs/vlsm.jpg)
![Treino](docs/treino.jpg)

## Tipos de pergunta

Endereço de rede, broadcast, quantidade de hosts, máscara a partir do prefixo, prefixo a partir da máscara, primeiro e último host, "esses dois IPs estão na mesma rede?", menor prefixo para N hosts e wildcard (ACL/OSPF).

## Rodando localmente

```bash
npm start      # http://localhost:5173
npm test       # testes com node --test
```

Só precisa de Node 18 ou mais novo. Não há `npm install`.

## Estrutura

```
src/core/ip.js       conversão IP ⇄ número, máscaras
src/core/subnet.js   cálculo, divisão, VLSM e gerador de perguntas
src/ui/app.js        interface das cinco abas
tests/               testes (incluindo 1.200 perguntas geradas e conferidas)
```

## Licença

MIT. Veja [LICENSE](LICENSE).
