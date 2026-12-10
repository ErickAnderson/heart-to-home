-- Seed the existing pilot cookbook without creating fake Auth users or public recipes.
-- No account IDs/emails are committed. A unique named owner/cookbook is required.
-- Empty databases skip this optional pilot data. Existing titles are never overwritten.
do $seed$
declare
 target_book uuid;
 target_owner uuid;
 matches integer;
 inserted integer;
begin
 select count(*) into matches from public.cookbooks c
 join public.profiles p on p.id=c.owner_id
 where c.name='Family cookbook' and p.name='Erick';
 if matches=0 then
  raise notice 'Sample recipes skipped: Erick’s Family cookbook does not exist.';
  return;
 end if;
 if matches<>1 then
  raise exception 'Sample recipe target is ambiguous; choose a unique owner/cookbook before seeding.';
 end if;
 select c.id,c.owner_id into target_book,target_owner from public.cookbooks c
 join public.profiles p on p.id=c.owner_id
 where c.name='Family cookbook' and p.name='Erick';
 insert into public.recipes(cookbook_id,author_id,title,story,ingredients,steps,servings,yield_unit,minutes,tags,photo_path,source_name,entry_measurements,status)
 select target_book,target_owner,r.title,r.story,r.ingredients,r.steps,r.servings,r.yield_unit,r.minutes,r.tags,r.photo_path,r.source_name,r.entry_measurements,'published'
 from jsonb_to_recordset($sample_recipes$[
  {
    "title": "Lemon & basil pasta",
    "story": "The recipe we always come back to when everyone stays for dinner.\n\nPrototype sample; original demo contributor: Tara.",
    "ingredients": [
      {
        "ingredient": "pasta",
        "amount": "400",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "basil",
        "amount": "2",
        "unit": "cup",
        "notes": "fresh"
      },
      {
        "ingredient": "lemon",
        "amount": "1",
        "unit": "whole",
        "notes": "zest and juice"
      },
      {
        "ingredient": "Parmesan",
        "amount": "60",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "olive oil",
        "amount": "4",
        "unit": "tbsp",
        "notes": ""
      },
      {
        "ingredient": "cherry tomatoes",
        "amount": "200",
        "unit": "g",
        "notes": ""
      }
    ],
    "steps": [
      "Cook the pasta in salted water until just tender. Save 240 ml pasta water.",
      "Blend basil, Parmesan, olive oil and lemon zest. Loosen with a splash of pasta water.",
      "Toss with pasta and halved tomatoes. Add lemon juice to taste and serve."
    ],
    "servings": 4,
    "yield_unit": "servings",
    "minutes": 25,
    "tags": [
      "Favourite"
    ],
    "photo_path": "sample:pasta.jpg",
    "source_name": "Heart to Home sample recipes",
    "entry_measurements": "metric"
  },
  {
    "title": "Sandy’s Sunday pancakes",
    "story": "“Our Sunday rule: nobody makes plans until the pancakes are gone.”\n\nPrototype sample; original demo contributor: Sandy.",
    "ingredients": [
      {
        "ingredient": "flour",
        "amount": "200",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "eggs",
        "amount": "2",
        "unit": "whole",
        "notes": ""
      },
      {
        "ingredient": "milk",
        "amount": "250",
        "unit": "ml",
        "notes": ""
      },
      {
        "ingredient": "sugar",
        "amount": "1",
        "unit": "tbsp",
        "notes": ""
      },
      {
        "ingredient": "baking powder",
        "amount": "1",
        "unit": "tsp",
        "notes": ""
      },
      {
        "ingredient": "berries",
        "amount": "150",
        "unit": "g",
        "notes": ""
      }
    ],
    "steps": [
      "Whisk the flour, sugar and baking powder together.",
      "Beat in the eggs and milk until just combined.",
      "Cook small ladles in a warm pan. Flip when bubbles appear, then serve with berries."
    ],
    "servings": 4,
    "yield_unit": "servings",
    "minutes": 20,
    "tags": [
      "Favourite"
    ],
    "photo_path": "sample:pancakes.jpg",
    "source_name": "Heart to Home sample recipes",
    "entry_measurements": "metric"
  },
  {
    "title": "The good toast",
    "story": "“The breakfast that somehow became our favourite dinner.”\n\nPrototype sample; original demo contributor: Haley.",
    "ingredients": [
      {
        "ingredient": "sourdough",
        "amount": "4",
        "unit": "whole",
        "notes": "measured as slices"
      },
      {
        "ingredient": "avocados",
        "amount": "2",
        "unit": "whole",
        "notes": ""
      },
      {
        "ingredient": "eggs",
        "amount": "4",
        "unit": "whole",
        "notes": ""
      },
      {
        "ingredient": "lemon",
        "amount": "1",
        "unit": "whole",
        "notes": ""
      },
      {
        "ingredient": "Salt and pepper",
        "amount": "",
        "unit": "whole",
        "notes": ""
      }
    ],
    "steps": [
      "Toast the sourdough until golden.",
      "Mash the avocado with lemon, salt and pepper.",
      "Cook the eggs your favourite way and pile everything onto the toast."
    ],
    "servings": 4,
    "yield_unit": "servings",
    "minutes": 10,
    "tags": [
      "Favourite"
    ],
    "photo_path": "sample:toast.jpg",
    "source_name": "Heart to Home sample recipes",
    "entry_measurements": "metric"
  },
  {
    "title": "Christmas gingerbread cookies",
    "story": "“A tray for the table and a tin to give away. Decorating them together is half the fun.”\n\nPrototype sample; original demo contributor: Sandy.",
    "ingredients": [
      {
        "ingredient": "plain flour",
        "amount": "350",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "butter",
        "amount": "125",
        "unit": "g",
        "notes": "softened"
      },
      {
        "ingredient": "brown sugar",
        "amount": "100",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "golden syrup",
        "amount": "150",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "egg",
        "amount": "1",
        "unit": "whole",
        "notes": ""
      },
      {
        "ingredient": "ground ginger",
        "amount": "2",
        "unit": "tsp",
        "notes": ""
      },
      {
        "ingredient": "cinnamon",
        "amount": "1",
        "unit": "tsp",
        "notes": ""
      },
      {
        "ingredient": "bicarbonate of soda",
        "amount": "1",
        "unit": "tsp",
        "notes": ""
      },
      {
        "ingredient": "icing sugar",
        "amount": "150",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "water",
        "amount": "2–3",
        "unit": "tsp",
        "notes": "plus more as needed"
      }
    ],
    "steps": [
      "Beat the butter and brown sugar until creamy. Mix in the golden syrup and egg.",
      "Stir together flour, ginger, cinnamon and bicarbonate of soda, then mix into the butter mixture to form a dough. Cover and chill for 30 minutes.",
      "Heat the oven to 180°C conventional. Roll the dough about 5 mm thick on a lightly floured surface, cut out festive shapes and arrange on lined trays with space between them.",
      "Bake for 10–12 minutes until the edges are lightly golden. Let the cookies firm up on the trays, then cool completely on a rack.",
      "Mix icing sugar with water a little at a time until thick enough to pipe. Decorate the cooled cookies and let the icing set before packing."
    ],
    "servings": 24,
    "yield_unit": "cookies",
    "minutes": 75,
    "tags": [
      "Christmas baking"
    ],
    "photo_path": "sample:christmas-gingerbread.jpg",
    "source_name": "Heart to Home sample recipes",
    "entry_measurements": "metric"
  },
  {
    "title": "Canadian poutine",
    "story": "“Crisp fries, squeaky cheese curds and plenty of hot gravy. Best shared straight away, with extra napkins.”\n\nPrototype sample; original demo contributor: Haley.",
    "ingredients": [
      {
        "ingredient": "potatoes",
        "amount": "1",
        "unit": "kg",
        "notes": "cut into fries"
      },
      {
        "ingredient": "neutral oil",
        "amount": "3",
        "unit": "tbsp",
        "notes": ""
      },
      {
        "ingredient": "cheese curds",
        "amount": "250",
        "unit": "g",
        "notes": "fresh"
      },
      {
        "ingredient": "butter",
        "amount": "30",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "plain flour",
        "amount": "30",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "beef stock",
        "amount": "500",
        "unit": "ml",
        "notes": ""
      },
      {
        "ingredient": "Salt and black pepper",
        "amount": "",
        "unit": "whole",
        "notes": ""
      }
    ],
    "steps": [
      "Heat the oven to 220°C conventional. Rinse the cut potatoes, dry thoroughly and toss with oil and a little salt. Spread in a single layer on two baking trays.",
      "Bake for 35–45 minutes, turning halfway, until golden and crisp.",
      "Meanwhile melt the butter in a saucepan. Whisk in the flour and cook for 2 minutes. Gradually whisk in the beef stock, then simmer for 5–8 minutes until thickened. Season to taste.",
      "Divide the hot fries between bowls, scatter with cheese curds and pour over piping-hot gravy. Serve immediately. This is an oven-fries version of the Canadian classic."
    ],
    "servings": 4,
    "yield_unit": "servings",
    "minutes": 55,
    "tags": [
      "Canadian comfort food"
    ],
    "photo_path": "sample:poutine.jpg",
    "source_name": "Heart to Home sample recipes",
    "entry_measurements": "metric"
  },
  {
    "title": "Brazilian brigadeiro",
    "story": "A little taste of Brazil to share around the table. Chocolate sprinkles on every bite.\n\nPrototype sample; original demo contributor: Erick.",
    "ingredients": [
      {
        "ingredient": "sweetened condensed milk",
        "amount": "395",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "butter",
        "amount": "20",
        "unit": "g",
        "notes": "plus a little for greasing"
      },
      {
        "ingredient": "unsweetened cocoa powder",
        "amount": "25",
        "unit": "g",
        "notes": ""
      },
      {
        "ingredient": "chocolate sprinkles",
        "amount": "100",
        "unit": "g",
        "notes": ""
      }
    ],
    "steps": [
      "Combine the condensed milk, butter and sifted cocoa in a heavy-bottomed saucepan.",
      "Cook over low heat for 10–15 minutes, stirring constantly and scraping the base and sides, until thick and the mixture pulls away from the bottom of the pan.",
      "Spread onto a lightly buttered plate. Cool completely, then chill until firm enough to roll, about 45 minutes.",
      "Lightly butter your hands. Scoop small, evenly sized portions and roll into balls.",
      "Roll each ball in chocolate sprinkles and place in small paper cases. Keep refrigerated until ready to share."
    ],
    "servings": 20,
    "yield_unit": "pieces",
    "minutes": 75,
    "tags": [
      "Brazilian dessert"
    ],
    "photo_path": "sample:brazilian-brigadeiro.jpg",
    "source_name": "Heart to Home sample recipes",
    "entry_measurements": "metric"
  }
]$sample_recipes$::jsonb)
 as r(title text,story text,ingredients jsonb,steps jsonb,servings numeric,yield_unit text,minutes integer,tags text[],photo_path text,source_name text,entry_measurements text)
 where not exists(select 1 from public.recipes existing where existing.cookbook_id=target_book and existing.title=r.title);
 get diagnostics inserted=row_count;
 raise notice 'Added % sample recipes to the private Family cookbook.',inserted;
end
$seed$;
