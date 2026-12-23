/**
 * Faux code affiché dans l'éditeur. 40 caractères maximum par ligne,
 * pour qu'aucune ligne ne soit coupée sur un téléphone (vérifié par les tests).
 */
export const FAUX_CODE = {
  bot: `import discord
import random
from excuses import une_excuse

TOKEN = "a-changer-avant-publication"
bot = discord.Client()

# 3 h du matin, tout va bien
@bot.event
async def on_ready():
    print("Je suis en ligne. Et toi ?")

@bot.event
async def on_message(msg):
    if msg.author == bot.user:
        return  # ne pas parler seul
    if "bonjour" in msg.content:
        await msg.reply("Il est tard.")
    if msg.content == "!ban":
        proie = random.choice(membres)
        await proie.ban()  # oups
    if msg.content == "!aide":
        await msg.reply(une_excuse())

def redemarrer():
    # eteindre, rallumer, esperer
    bot.close()
    bot.run(TOKEN)

bot.run(TOKEN)
`,
};

const MOTS = new Set(('import from async await def return if else elif for while in not and or class try except '
  + 'with as pass None True False raise lambda global').split(' '));

const JETONS = /(#.*$|\/\/.*$)|("[^"]*"?|'[^']*'?)|(@\w+(?:\.\w+)*)|(\b\d[\d_.]*\b)|([A-Za-z_]\w*)(?=(\s*\())?|(\s+|.)/g;

/** Découpe une ligne en morceaux [style, texte] pour la coloration. */
export function colorer(ligne) {
  const morceaux = [];
  for (const [, commentaire, chaine, decorateur, nombre, mot, appel, autre] of ligne.matchAll(JETONS)) {
    if (commentaire !== undefined) morceaux.push(['com', commentaire]);
    else if (chaine !== undefined) morceaux.push(['txt', chaine]);
    else if (decorateur !== undefined) morceaux.push(['fon', decorateur]);
    else if (nombre !== undefined) morceaux.push(['num', nombre]);
    else if (mot !== undefined) morceaux.push([MOTS.has(mot) ? 'mot' : (appel ? 'fon' : ''), mot]);
    else morceaux.push(['', autre]);
  }
  return morceaux;
}

const cache = new Map();

/** Lignes prêtes à afficher d'un faux fichier. */
export function lignesDe(id) {
  if (!cache.has(id)) {
    const source = FAUX_CODE[id] ?? FAUX_CODE.bot;
    cache.set(id, source.replace(/\n$/, '').split('\n').map((ligne) => ({ longueur: ligne.length, morceaux: colorer(ligne) })));
  }
  return cache.get(id);
}
