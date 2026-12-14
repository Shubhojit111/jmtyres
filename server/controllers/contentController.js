import { getHomeContent, updateHomeContent, getBusiness, getBusinessEditable, updateBusiness as saveBusiness } from '../services/contentService.js';
import { send } from '../utils/http.js';

export async function home(_req,res) {send(res,{content:await getHomeContent()});}
export async function updateHome(req,res) {send(res,{content:await updateHomeContent(req.body,req.actor)});}
export async function business(_req,res) {send(res,{business:await getBusiness()});}
export async function businessAdmin(_req,res) {send(res,{business:await getBusinessEditable()});}
export async function updateBusiness(req,res) {send(res,{business:await saveBusiness(req.body,req.actor)});}
