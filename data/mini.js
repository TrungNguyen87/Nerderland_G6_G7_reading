/* Each row of the picture sheets holds two stories. The first choice is
   correct in the source. It gets shuffled once when the book opens. */
window.MINI_BOOKS = [
  {
    id:'poort', title:{nl:'Klop, klop!', en:'Knock, knock!'},
    pages:{
      nl:['Klop, klop! Wie is daar? Zadi doet de poort open.', 'Het is Musa. Zijn lamp geeft licht. Maar wat piept er in zijn jas?', '“Miauw!” Een klein kopje komt tevoorschijn. “Ik ben Noer. Ik zoek mijn baasje.”'],
      en:['Knock, knock! Who is there? Zadi opens the gate.', 'It is Musa. His lamp shines bright. But what is squeaking in his coat?', '“Meow!” A little head pops out. “I’m Noor. I’m looking for my friend.”']
    },
    ask:{nl:'Wie zegt miauw?', en:'Who says meow?'},
    options:[{icon:'🐱',nl:'De kat',en:'The cat'},{icon:'🐶',nl:'De hond',en:'The dog'}]
  },
  {
    id:'noer', title:{nl:'Het sterretje', en:'The little star'},
    pages:{
      nl:['Zadi aait Noer. Snor, snor, snor. Er blinkt iets aan haar nek.', '“Een ster!” zegt Karim. “Die heb ik gemaakt. Dit is de kat van mijn vriend Farid!”', '“Wij gaan hem zoeken”, zegt Zadi. De ster knippert. Op de grond rolt een tapijt open.'],
      en:['Zadi strokes Noor. Purr, purr, purr. Something shines on her neck.', '“A star!” says Karim. “I made that. This is my friend Farid’s cat!”', '“We’ll go and find him,” says Zadi. The star blinks. A carpet rolls out on the floor.']
    },
    ask:{nl:'Wat blinkt er aan de halsband?', en:'What shines on the collar?'},
    options:[{icon:'⭐',nl:'Een ster',en:'A star'},{icon:'🔑',nl:'Een sleutel',en:'A key'}]
  },
  {
    id:'tapijt', title:{nl:'Hup, omhoog!', en:'Up we go!'},
    pages:{
      nl:['Zadi en Noer zitten op het rode tapijt. “Hup, omhoog!”', 'Zoef! Ze vliegen over de daken. “Zie jij Farid?” vraagt Zadi. Noer ziet alleen haar staart.', '“Piep, piep!” Wie roept daar? Het tapijt zakt naar een boom.'],
      en:['Zadi and Noor sit on the red carpet. “Up we go!”', 'Whoosh! They fly over the roofs. “Can you see Farid?” asks Zadi. Noor can only see her tail.', '“Peep, peep!” Who is calling? The carpet dips down to a tree.']
    },
    ask:{nl:'Welke kleur heeft het tapijt?',en:'What colour is the carpet?'},
    options:[{icon:'🔴',nl:'Rood',en:'Red'},{icon:'🔵',nl:'Blauw',en:'Blue'}]
  },
  {
    id:'nest', title:{nl:'Drie gele snavels',en:'Three yellow beaks'},
    pages:{
      nl:['In de boom is een nest. Eén, twee, drie kleine vogels doen hun snavel open.', '“Wie heeft Farid gezien?” vraagt Zadi. “Ik! Ik! Ik!” piepen ze.', '“Hij bakt brood. Volg je neus!” Zadi snuift. Mmm, warm brood! Daar is de bakkerij.'],
      en:['There is a nest in the tree. One, two, three little birds open their beaks.', '“Who has seen Farid?” asks Zadi. “Me! Me! Me!” they peep.', '“He’s baking bread. Follow your nose!” Zadi sniffs. Mmm, warm bread! There is the bakery.']
    },
    ask:{nl:'Hoeveel vogels zitten er in het nest?',en:'How many birds are in the nest?'},
    options:[{icon:'🐥🐥🐥',nl:'Drie',en:'Three'},{icon:'🐥',nl:'Eén',en:'One'}]
  },
  {
    id:'brood', title:{nl:'Hatsjie!',en:'Achoo!'},
    pages:{
      nl:['“Noer!” roept Farid. De kat springt in zijn armen. Dan steekt ze haar neus in het meel.', 'Hatsjie! Nu heeft ze een witte snor. Zadi lacht. “Mijn vriend Karim mist jou, Farid.”', '“En ik mis hem!” Samen bakken ze een rond brood voor Karim. Noer mag de kruimels tellen.'],
      en:['“Noor!” cries Farid. The cat jumps into his arms. Then she sticks her nose in the flour.', 'Achoo! Now she has a white moustache. Zadi laughs. “My friend Karim misses you, Farid.”', '“I miss him too!” Together they bake a round loaf for Karim. Noor can count the crumbs.']
    },
    ask:{nl:'Wat bakken ze?',en:'What do they bake?'},
    options:[{icon:'🍞',nl:'Brood',en:'Bread'},{icon:'🎂',nl:'Taart',en:'Cake'}]
  },
  {
    id:'vriend', title:{nl:'Een dikke knuffel',en:'A big hug'},
    pages:{
      nl:['Klop, klop! Nu doet Karim de poort open. Hij ziet een brood. Daarachter ziet hij twee ogen.', '“Farid!” Ze geven elkaar een dikke knuffel. Noer duwt haar kopje ertussen. Zij wil ook!', 'Ze delen het brood. “Nog één verhaal?” vraagt Karim. Zadi begint. “Klop, klop! Wie is daar?”'],
      en:['Knock, knock! This time Karim opens the gate. He sees a loaf of bread. Two eyes peek out behind it.', '“Farid!” They give each other a big hug. Noor pokes her head between them. She wants one too!', 'They share the bread. “One more story?” asks Karim. Zadi begins. “Knock, knock! Who is there?”']
    },
    ask:{nl:'Wat geven de vrienden elkaar?',en:'What do the friends give each other?'},
    options:[{icon:'🫂',nl:'Een knuffel',en:'A hug'},{icon:'🎈',nl:'Een ballon',en:'A balloon'}]
  },
  {
    id:'vos', title:{nl:'Het woord van Eend',en:'Duck’s word'},
    pages:{
      nl:['Vos leest een boek. Eend wil ook lezen. “Ik ken maar één woord”, zegt hij.', '“Dat is genoeg”, zegt Vos. “Er was eens een eend. Die zei …”', '“Kwak!” roept Eend. “Precies!” zegt Vos. Nu lezen ze het hele boek samen.'],
      en:['Fox reads a book. Duck wants to read too. “I only know one word,” he says.', '“That’s enough,” says Fox. “Once there was a duck. The duck said …”', '“Quack!” cries Duck. “Exactly!” says Fox. Now they read the whole book together.']
    },
    ask:{nl:'Wie leest mee met Vos?',en:'Who reads with Fox?'},
    options:[{icon:'🦆',nl:'Eend',en:'Duck'},{icon:'🐸',nl:'Kikker',en:'Frog'}]
  },
  {
    id:'beer', title:{nl:'De bloem van Beer',en:'Bear’s flower'},
    pages:{
      nl:['Beer ligt heel stil. Er zit een bloem op zijn neus. Een roze bloem die kriebelt.', 'De bloem klapt dicht. De bloem klapt open. Hé, dat zijn vleugels!', 'De vlinder vliegt op. Beer zwaait. Nu kriebelt zijn neus vanzelf.'],
      en:['Bear lies very still. A flower sits on his nose. A tickly pink flower.', 'The flower folds up. The flower opens. Hey, those are wings!', 'The butterfly flies away. Bear waves. Now his nose tickles all by itself.']
    },
    ask:{nl:'Wie zat op de neus van Beer?',en:'Who sat on Bear’s nose?'},
    options:[{icon:'🦋',nl:'Een vlinder',en:'A butterfly'},{icon:'🐝',nl:'Een bij',en:'A bee'}]
  },
  {
    id:'zee', title:{nl:'Een huisje voor Krab',en:'A home for Crab'},
    pages:{
      nl:['Octo vindt een schelp. Roze van buiten. Stil van binnen. Of toch niet?', 'Tik, tik, tik. Twee kleine scharen steken uit de schelp. “Hallo, ik ben Krab!”', '“Oeps”, zegt Octo. “Ik til je hele huis op!” Ze zet de schelp zachtjes terug op het zand.'],
      en:['Octo finds a shell. Pink outside. Quiet inside. Or is it?', 'Tap, tap, tap. Two tiny claws poke out of the shell. “Hello, I’m Crab!”', '“Oops,” says Octo. “I picked up your whole house!” She gently puts the shell back on the sand.']
    },
    ask:{nl:'Wie woont in de schelp?',en:'Who lives in the shell?'},
    options:[{icon:'🦀',nl:'Krab',en:'Crab'},{icon:'🐳',nl:'Walvis',en:'Whale'}]
  },
  {
    id:'plas', title:{nl:'Plits, plats, plons',en:'Splish, splash'},
    pages:{
      nl:['Het regent. Pip trekt haar rode laarzen aan. In de plas ziet ze twee lange oren.', '“Spring je mee?” vraagt Pip. De oren wiebelen. Eén, twee, plons!', 'De oren zijn weg. Pip wacht. Het water wordt stil. Kijk, daar is haar spiegelbeeld weer!'],
      en:['It is raining. Pip puts on her red boots. She sees two long ears in the puddle.', '“Want to jump with me?” asks Pip. The ears wiggle. One, two, splash!', 'The ears are gone. Pip waits. The water goes still. Look, there is her reflection again!']
    },
    ask:{nl:'Wat trekt Pip aan haar voeten?',en:'What does Pip put on her feet?'},
    options:[{icon:'👢',nl:'Laarzen',en:'Boots'},{icon:'🧤',nl:'Wanten',en:'Mittens'}]
  },
  {
    id:'feest', title:{nl:'Blaas maar, Dino!',en:'Blow, Dino!'},
    pages:{
      nl:['Dino is jarig. Er staat één kaarsje op de taart. Dino blaast. Pfff! Het vlammetje danst.', 'Dino blaast nog eens. Pfffff! Het vlammetje buigt. Dan staat het weer rechtop.', '“Help je mee?” Adem in. En … blaas! Nu is het kaarsje uit. Een stukje voor jou en een stukje voor Dino.'],
      en:['It is Dino’s birthday. There is one candle on the cake. Dino blows. Puff! The flame dances.', 'Dino blows again. Puuuff! The flame bends down. Then it pops back up.', '“Can you help?” Breathe in. And … blow! The candle is out. A slice for you and a slice for Dino.']
    },
    ask:{nl:'Wat stond op de taart te branden?',en:'What was burning on the cake?'},
    options:[{icon:'🕯️',nl:'Een kaarsje',en:'A candle'},{icon:'💡',nl:'Een lampje',en:'A light bulb'}]
  },
  {
    id:'maan', title:{nl:'Biep op de maan',en:'Beep on the moon'},
    pages:{
      nl:['Biep zit op de maan. In zijn hand ligt een ster. “Ben je de weg kwijt?”', 'De ster knippert. Eén keer. Twee keer. Aan de hemel knippert een grote ster terug.', 'Biep tilt de kleine ster op. Wip! Daar zweeft ze al naar huis. Elke avond zwaait Biep naar twee lichtjes.'],
      en:['Beep sits on the moon. A star rests in his hand. “Are you lost?”', 'The star blinks. Once. Twice. A big star in the sky blinks back.', 'Beep lifts the little star. Whoosh! She floats home. Every night Beep waves at two little lights.']
    },
    ask:{nl:'Wat had Biep in zijn hand?',en:'What was in Beep’s hand?'},
    options:[{icon:'⭐',nl:'Een ster',en:'A star'},{icon:'🍎',nl:'Een appel',en:'An apple'}]
  }
];
