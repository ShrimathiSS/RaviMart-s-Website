import { verifyToken, signAccess } from '../utils/jwt.js';

export function authenticate(req, res, next){
  const token = req.cookies?.access_token;
  if(!token){ return res.status(401).json({ message: 'Unauthorized' }); }
  const payload = verifyToken(token);
  if(!payload){ return res.status(401).json({ message: 'Unauthorized' }); }
  req.user = { id: payload.sub, role: payload.role, tv: payload.tv };
  next();
}

export function optionalAuthenticate(req, res, next){
  const token = req.cookies?.access_token;
  if(token){
    const payload = verifyToken(token);
    if(payload){
      req.user = { id: payload.sub, role: payload.role, tv: payload.tv };
    }
  }
  next();
}

export function requireRole(roles){
  return (req, res, next) => {
    if(!req.user || !roles.includes(req.user.role)){
      return res.status(403).json({ message: 'Forbidden' });
    }
    next();
  };
}

export function setAuthCookies(res, payload){
  const token = signAccess(payload);
  const cookieSecure = process.env.COOKIE_SECURE === 'true';
  const sameSite = cookieSecure ? 'none' : 'lax';
  res.cookie('access_token', token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite,
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 7,
  });
}

export function clearAuthCookies(res){
  res.clearCookie('access_token', { path: '/' });
}
