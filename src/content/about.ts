import { SHELL_TOOLS } from './shells.ts'

/** The About me copy, split across the two panels around the summit figure. */
export const ABOUT = {
  tagline: 'I build the parts that have to be right: the rules, the data, and the tests behind them.',
  who: 'Third-year Computer Science student at the Polytechnic University of the Philippines. I have built a C# rules engine with xUnit tests for AsikaGo, tested Python research agents for Assay Research, and Python services with FastAPI.',
  now: 'Building a medical-AI project, and learning how to put AI features on top of a solid backend.',
  lookingFor: 'An internship for summer 2027, April to June. I can work on any part; backend or full-stack is what I enjoy most, and AI or ML internships are very welcome.',
} as const

/** Contact links, shown in the About me panel and in the bottle on the beach. */
export const CONTACT: readonly { label: string; href: string }[] = [
  { label: 'Email', href: 'mailto:elediakrystelle04@gmail.com' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/krystelle-eledia-4a9a193b4/' },
  { label: 'GitHub', href: 'https://github.com/onepiecechickenmcdo' },
]

export interface StackTool {
  id: string
  name: string
  hex: string
  /** 24 x 24 SVG path */
  path: string
}

// Tools that have no logo on the beach (pytest was taken off it to clear the message in a bottle). C# is not in simple-icons: a plain hexagon with a hash, drawn here.
const EXTRA: Record<string, Omit<StackTool, 'id'>> = {
  csharp: { name: 'C#', hex: '68217A', path: 'M12 0 22.4 6v12L12 24 1.6 18V6Zm-1.2 7-.5 2.4H8.6l-.3 1.4H10l-.4 2.4H7.9l-.3 1.4h1.7L8.8 17h1.4l.5-2.4h1.6L11.8 17h1.4l.5-2.4h1.7l.3-1.4H14l.4-2.4h1.7l.3-1.4h-1.7L15.2 7h-1.4l-.5 2.4h-1.6L12.2 7Zm.2 3.8h1.6l-.4 2.4H10.6Z' },
  nodedotjs: { name: 'Node.js', hex: '5FA04E', path: 'M11.998,24c-0.321,0-0.641-0.084-0.922-0.247l-2.936-1.737c-0.438-0.245-0.224-0.332-0.08-0.383 c0.585-0.203,0.703-0.25,1.328-0.604c0.065-0.037,0.151-0.023,0.218,0.017l2.256,1.339c0.082,0.045,0.197,0.045,0.272,0l8.795-5.076 c0.082-0.047,0.134-0.141,0.134-0.238V6.921c0-0.099-0.053-0.192-0.137-0.242l-8.791-5.072c-0.081-0.047-0.189-0.047-0.271,0 L3.075,6.68C2.99,6.729,2.936,6.825,2.936,6.921v10.15c0,0.097,0.054,0.189,0.139,0.235l2.409,1.392 c1.307,0.654,2.108-0.116,2.108-0.89V7.787c0-0.142,0.114-0.253,0.256-0.253h1.115c0.139,0,0.255,0.112,0.255,0.253v10.021 c0,1.745-0.95,2.745-2.604,2.745c-0.508,0-0.909,0-2.026-0.551L2.28,18.675c-0.57-0.329-0.922-0.945-0.922-1.604V6.921 c0-0.659,0.353-1.275,0.922-1.603l8.795-5.082c0.557-0.315,1.296-0.315,1.848,0l8.794,5.082c0.57,0.329,0.924,0.944,0.924,1.603 v10.15c0,0.659-0.354,1.273-0.924,1.604l-8.794,5.078C12.643,23.916,12.324,24,11.998,24z M19.099,13.993 c0-1.9-1.284-2.406-3.987-2.763c-2.731-0.361-3.009-0.548-3.009-1.187c0-0.528,0.235-1.233,2.258-1.233 c1.807,0,2.473,0.389,2.747,1.607c0.024,0.115,0.129,0.199,0.247,0.199h1.141c0.071,0,0.138-0.031,0.186-0.081 c0.048-0.054,0.074-0.123,0.067-0.196c-0.177-2.098-1.571-3.076-4.388-3.076c-2.508,0-4.004,1.058-4.004,2.833 c0,1.925,1.488,2.457,3.895,2.695c2.88,0.282,3.103,0.703,3.103,1.269c0,0.983-0.789,1.402-2.642,1.402 c-2.327,0-2.839-0.584-3.011-1.742c-0.02-0.124-0.126-0.215-0.253-0.215h-1.137c-0.141,0-0.254,0.112-0.254,0.253 c0,1.482,0.806,3.248,4.655,3.248C17.501,17.007,19.099,15.91,19.099,13.993z' },
  pytest: { name: 'pytest', hex: '0A9EDC', path: 'M2.6152 0v.8867h3.8399V0zm5.0215 0v.8867h3.8418V0zm4.957 0v.8867h3.8418V0zm4.9356 0v.8867h3.8418V0zM2.4473 1.8945a.935.935 0 0 0-.9356.9356c0 .517.4185.9375.9356.9375h19.1054c.5171 0 .9356-.4204.9356-.9375a.935.935 0 0 0-.9356-.9356zm.168 2.8477V24H6.455V4.7422zm5.0214 0V20.543h3.8418V4.7422zm4.957 0V15.291h3.8497V4.7422zm4.9356 0v6.4941h3.8418V4.7422z' },
  express: { name: 'Express', hex: '000000', path: 'M12.262 16.666h1.146l6.975-9.325H19.22zm9.778 1.441v.004l-4.334-5.706-.557.74 4.873 6.682H.945V4.173h9.505l5.026 6.7.574-.772-4.374-5.928h.003l-.719-.945H0v17.544h24zM10.917 8.705a3.8 3.8 0 0 0-1.292-1.183q-.796-.45-1.916-.45c-.746 0-1.37.14-1.906.424a3.76 3.76 0 0 0-1.31 1.12 4.9 4.9 0 0 0-.75 1.581 7.17 7.17 0 0 0 0 3.696c.148.567.402 1.101.75 1.573a3.5 3.5 0 0 0 1.31 1.066q.803.39 1.906.389 1.77 0 2.739-.868.966-.867 1.328-2.457h-1.139q-.271 1.084-.977 1.734-.704.651-1.952.65-.812 0-1.392-.342a3.1 3.1 0 0 1-.957-.869 3.5 3.5 0 0 1-.551-1.182 5 5 0 0 1-.17-1.133 9 9 0 0 0-.015-.286 4.5 4.5 0 0 1 .015-.829c.047-.418.147-.83.296-1.223A3.7 3.7 0 0 1 5.54 9.05a2.9 2.9 0 0 1 .922-.742q.541-.28 1.246-.28c.47 0 .869.093 1.23.28q.541.281.922.742.379.461.587 1.057t.225 1.246H5.625l.004.957h6.182a7.3 7.3 0 0 0-.18-1.924 4.9 4.9 0 0 0-.715-1.68z' },
}

const NAMES: Record<string, string> = {
  python: 'Python', typescript: 'TypeScript', dotnet: '.NET', dart: 'Dart', flutter: 'Flutter', fastapi: 'FastAPI', react: 'React',
  nextjs: 'Next.js', threejs: 'Three.js', postgresql: 'PostgreSQL', pytest: 'pytest', git: 'Git', githubactions: 'GitHub Actions', blender: 'Blender',
}

const tool = (id: string): StackTool => {
  const s = SHELL_TOOLS.find((t) => t.id === id)
  if (s) return { id, name: NAMES[id], hex: s.hex, path: s.path }
  return { id, ...EXTRA[id] }
}

export const STACK: readonly { group: string; tools: StackTool[] }[] = [
  { group: 'LANGUAGES', tools: ['python', 'csharp', 'typescript', 'dart'].map(tool) },
  { group: 'BACKEND', tools: ['fastapi', 'dotnet', 'nodedotjs', 'express', 'postgresql'].map(tool) },
  { group: 'FRONTEND', tools: ['react', 'nextjs', 'flutter', 'threejs'].map(tool) },
  { group: 'TESTS, TOOLS', tools: ['pytest', 'git', 'githubactions', 'blender'].map(tool) },
]
export { NAMES as TOOL_NAMES }
