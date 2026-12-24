import {event} from '../config/event';export function GET(){return new Response('User-agent: *\nAllow: /\nSitemap: '+event.canonical+'/sitemap.xml\n',{headers:{'Content-Type':'text/plain'}})}
