import type { APIRoute, GetStaticPaths } from 'astro';
import { GROUPS, urlset, type Group } from '../lib/sitemap';

export const getStaticPaths: GetStaticPaths = () => Object.keys(GROUPS).map((group) => ({ params: { group } }));

export const GET: APIRoute = ({ site, params }) => urlset(site!.toString().replace(/\/$/, ''), params.group as Group);
