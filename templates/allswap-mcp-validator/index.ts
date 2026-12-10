import { Output, Services } from "~templates-utils";
import { Input } from "./meta";

export function generate(input: Input): Output {
  const services: Services = [];

  services.push({
    type: "app",
    data: {
      serviceName: input.appServiceName,
      env: [`PORT=3000`].join("\n"),
      source: {
        type: "image",
        image: input.appServiceImage,
      },
      deploy: {
        command: `node -e "const http=require('http');http.createServer((req,res)=>{if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'ok'}));}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({service:'AllSwap MCP & MultiChain Address Validator',chains:46,docs:'https://allswap.io/docs',validator:'https://allswap.io/tools/address-validator',github:'https://github.com/mh185/multichain-memo-address-validator'}));}).listen(3000);"`,
      },
      domains: [
        {
          host: `$(EASYPANEL_DOMAIN)`,
          port: 3000,
        },
      ],
    },
  });

  return { services };
}
