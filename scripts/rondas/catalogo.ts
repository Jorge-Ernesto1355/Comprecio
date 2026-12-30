/**
 * Productos que se venden en México. Marcas y presentaciones conocidas; los precios son ESTIMADOS
 * salvo los que cita docs/fuentes.md. Impuesto: 0 = IVA 0 %, 16 = IVA 16 %, 8 = IVA 0 % e IEPS 8 %,
 * R = refresco (IVA 16 % e IEPS por litro).
 *
 * tipo | marca | variedades | tamaño:precio | impuesto
 */
const LINEAS = `
Refresco|Coca-Cola|,Sin Azúcar,Light|235 ml:12,355 ml:18,600 ml:23,1 L:26,1.5 L:33,2 L:39,2.5 L:45,3 L:49,6x355 ml:98,12x355 ml:189|R
Refresco|Pepsi|,Light,Black|355 ml:16,600 ml:19,1.5 L:28,2 L:32,3 L:41|R
Refresco|Sprite|,Sin Azúcar|355 ml:17,600 ml:20,2 L:36|R
Refresco|Fanta|Naranja,Fresa|355 ml:17,600 ml:20,2 L:36|R
Refresco|Sidral Mundet|Manzana,Manzana Verde|355 ml:17,600 ml:19.5,2 L:35|R
Refresco|Squirt|Toronja|355 ml:16,600 ml:19,2 L:33,3 L:42|R
Refresco|Jarritos|Tamarindo,Mandarina,Piña,Tutifruti|370 ml:15,600 ml:17,2 L:27|R
Refresco|Peñafiel|Limón,Naranjada,Toronja|600 ml:18,2 L:31|R
Agua Mineral|Topo Chico||355 ml:19,600 ml:22,1.5 L:35|16
Agua Mineral|Peñafiel||355 ml:15,600 ml:17,2 L:30|16
Agua|Bonafont||600 ml:10,1 L:14,1.5 L:16,4 L:33,6 L:45|16
Agua|Ciel||600 ml:11,1 L:14,1.5 L:17,5 L:38|16
Agua|E-Pura||600 ml:9,1 L:12,1.5 L:15,10 L:42|16
Bebida Hidratante|Gatorade|Lima Limón,Naranja,Ponche de Frutas,Uva|500 ml:24,600 ml:27,1 L:36|R
Bebida Hidratante|Electrolit|Coco,Fresa,Manzana,Naranja Mandarina|625 ml:26|0
Bebida Energética|Monster|,Mango Loco|473 ml:44|R
Bebida Energética|Vive 100|,Moras|500 ml:19|R
Jugo|Del Valle|Manzana,Durazno,Mango,Naranja|250 ml:12,413 ml:17,1 L:32|R
Jugo|Jumex|Manzana,Durazno,Mango,Guayaba|335 ml:16,1 L:31,1.89 L:49|R
Jugo|Boing|Mango,Guayaba,Fresa,Tamarindo|250 ml:10,500 ml:17|R
Jugo|V8|,Picante|340 ml:21,1 L:47|16
Leche|Lala|Entera,Deslactosada,Light,Semidescremada|1 L:29,1.5 L:43,1.8 L:51,250 ml:12|0
Leche|Alpura|Entera,Deslactosada,Light,Semidescremada|1 L:29.5,1.5 L:43.5,250 ml:12.5|0
Leche|Santa Clara|Entera,Deslactosada,Light|1 L:35,180 ml:14|0
Leche|San Marcos|Entera,Deslactosada|1 L:26|0
Leche|Great Value|Entera,Deslactosada,Light|1 L:23.5|0
Leche en Polvo|Nido|Entera,Deslactosada|360 g:89,1.5 kg:319|0
Leche Condensada|La Lechera||375 g:36,190 g:22|0
Leche Evaporada|Carnation|Clavel,Deslactosada|360 g:24|0
Yogurt|Danone|Fresa,Natural,Durazno,Mango|220 g:15,900 g:52|0
Yogurt|Yoplait|Fresa,Natural,Manzana,Piña Coco|125 g:9.5,242 g:16,1 kg:53|0
Yogurt|Lala|Fresa,Natural,Nuez|220 g:14,1 kg:49|0
Yogurt Griego|Oikos|Natural,Fresa,Arándano|150 g:21,900 g:98|0
Yogurt Griego|Fage|Natural,Fresa|150 g:32,454 g:109|0
Leche Fermentada|Yakult||80 ml:9|0
Crema|Lala|Ácida,Entera Reducida|200 ml:19,450 ml:38,900 ml:69|0
Crema|Alpura|Ácida|200 ml:20,450 ml:39,900 ml:71|0
Crema para Batir|Lyncott||250 ml:36,1 L:119|0
Mantequilla|Lala|Sin Sal,Con Sal|90 g:26,225 g:58|0
Mantequilla|Gloria|Sin Sal,Con Sal|90 g:33,225 g:76|0
Margarina|Primavera|Untable,Chantilly|190 g:26,400 g:49|0
Queso Panela|Lala||200 g:43,400 g:82|0
Queso Panela|FUD||200 g:41,400 g:79|0
Queso Oaxaca|Lala||400 g:89|0
Queso Oaxaca|Nochebuena||400 g:98|0
Queso Manchego|Nochebuena||200 g:58,400 g:109|0
Queso Manchego|Lala||400 g:99|0
Queso Amarillo|Kraft||140 g:32,276 g:59|0
Queso Crema|Philadelphia|,Light|180 g:46|0
Huevo Blanco|San Juan||12 pz:39,18 pz:56,30 pz:88|0
Huevo Blanco|Bachoco||12 pz:41,18 pz:58,30 pz:92|0
Huevo Rojo|Bachoco||12 pz:45,18 pz:64|0
Pan Blanco|Bimbo||540 g:45,680 g:52|0
Pan Integral|Bimbo|,Doble Fibra|480 g:49,720 g:62|0
Pan Multigrano|Oroweat||680 g:72|0
Pan para Hamburguesa|Bimbo||8 pz:46|0
Pan para Hot Dog|Bimbo||8 pz:42|0
Pan Tostado|Bimbo|Clásico,Integral|210 g:32|0
Pan Blanco|Wonder||567 g:39|0
Tortillas de Harina|Tía Rosa||10 pz:24,20 pz:41|0
Tortillas de Harina|Wonder|Integrales,Clásicas|10 pz:23|0
Tostadas|Charras||325 g:34|0
Tostadas|Milpa Real||360 g:36|0
Mantecadas|Bimbo|Vainilla,Nuez|125 g:22|8
Conchas|Bimbo||120 g:21|8
Roles de Canela|Bimbo||120 g:23|8
Donas|Bimbo|Azucaradas,Espolvoreadas|105 g:22|8
Pastelito|Marinela|Gansito,Pingüinos,Choco Roles,Submarinos Fresa|50 g:18,80 g:25|8
Galletas|Marinela|Príncipe Chocolate,Canelitas,Triki Trakes,Barritas Fresa,Barritas Piña|75 g:17,300 g:49|8
Galletas|Gamesa|Emperador Chocolate,Emperador Vainilla,Chokis,Marías,Saladitas,Arcoiris|91 g:18,170 g:26,432 g:52|8
Galletas|Oreo||114 g:22,432 g:64|8
Galletas|Ritz||100 g:20,300 g:49|8
Galletas|Cuétara|Marías,Surtido Rico|170 g:19,500 g:72|8
Botana|Sabritas|Original,Adobadas,Limón,Crema y Especias|42 g:19,160 g:58|8
Botana|Doritos|Nacho,Flamin Hot,Incógnita|58 g:19,146 g:52|8
Botana|Cheetos|Torciditos,Flamin Hot,Bolitas|50 g:14,145 g:46|8
Botana|Ruffles|Original,Queso|50 g:19,140 g:55|8
Botana|Takis|Fuego,Original,Blue Heat|65 g:18,190 g:49|8
Botana|Chips|Sal,Jalapeño,Fuego|42 g:20,170 g:62|8
Cacahuates|Mafer|Salados,Japonés|65 g:18,180 g:45|8
Cacahuates|Nishikawa|Japonés|100 g:14,200 g:27|8
Palomitas|Act II|Mantequilla,Extra Mantequilla,Natural|80 g:17|8
Chocolate|Carlos V|,Blanco|18 g:8,20 g:9|8
Chocolate|Snickers||48 g:19|8
Chocolate|Kinder|Delice,Bueno|42 g:20|8
Chocolate|Hersheys|Leche,Almendras,Cookies|40 g:23|8
Chocolate en Polvo|Nesquik||357 g:56,800 g:112|8
Chocolate en Polvo|Choco Milk||350 g:52,800 g:105|8
Chocolate de Mesa|Abuelita||540 g:99|8
Dulce|Pulparindo|Original,Extra Picante|14 g:4|8
Mazapán|De la Rosa||28 g:6,12 pz:62|8
Chicle|Trident|Menta,Hierbabuena,Canela|4 pz:5,18 pz:19|16
Cereal|Kelloggs|Corn Flakes,Zucaritas,Choco Krispis,Froot Loops,All-Bran|260 g:49,490 g:79|8
Cereal|Nestlé|Fitness,Cheerios,Nesquik|330 g:61,570 g:89|8
Avena|Quaker|Hojuelas,Instantánea Manzana|400 g:27,1 kg:55|0
Avena|3 Minutos|Hojuelas|400 g:24|0
Harina de Trigo|Selecta||1 kg:23|0
Harina de Trigo|Tres Estrellas||1 kg:25,500 g:15|0
Harina de Maíz|Maseca||1 kg:22,500 g:13|0
Harina de Maíz|Minsa||1 kg:20|0
Harina para Hot Cakes|Tres Estrellas|,Integral|500 g:31,800 g:46|0
Arroz|Verde Valle|Súper Extra,Integral|500 g:22,900 g:39|0
Arroz|SOS||500 g:20,900 g:36|0
Arroz|Great Value||900 g:26|0
Frijol Negro|Verde Valle||500 g:26,900 g:44|0
Frijol Peruano|Verde Valle||500 g:35,900 g:59|0
Frijol Bayo|La Merced||900 g:42|0
Frijoles Refritos|La Costeña|Bayos,Negros|430 g:23,580 g:29|0
Frijoles Refritos|Isadora|Bayos,Negros|430 g:25|0
Lenteja|Verde Valle||500 g:23|0
Lenteja|La Merced||500 g:21|0
Azúcar|Zulka|Estándar,Mascabado|1 kg:35,2 kg:66|0
Azúcar|Great Value|Estándar,Refinada|1 kg:28,2 kg:54|0
Sal|La Fina||1 kg:19,500 g:14|0
Aceite Vegetal|Nutrioli||400 ml:27,850 ml:47,946 ml:52|0
Aceite Vegetal|Capullo||840 ml:54|0
Aceite Vegetal|123||500 ml:28,1 L:49|0
Aceite de Oliva|Carbonell|Extra Virgen,Clásico|250 ml:99,500 ml:179|0
Aceite en Aerosol|Pam|Canola,Oliva|170 g:75|0
Atún en Agua|Dolores||133 g:22,295 g:43|0
Atún en Aceite|Dolores||133 g:22,295 g:43|0
Atún en Agua|Tuny||130 g:19|0
Atún en Aceite|Tuny||130 g:19|0
Atún en Agua|Herdez||130 g:21|0
Sardina en Tomate|Calmex||155 g:26,425 g:49|0
Mayonesa|McCormick|Limón,Light|190 g:32,390 g:57,725 g:98|0
Mayonesa|Hellmanns|,Light|190 g:29,355 g:49|0
Mostaza|McCormick||115 g:14,430 g:35|0
Salsa Catsup|Del Monte||320 g:21,1 kg:49|0
Salsa Catsup|Heinz||397 g:42|0
Salsa|Valentina|Etiqueta Amarilla,Etiqueta Negra|370 ml:17,1 L:35|0
Salsa|Herdez|Casera,Verde|210 g:15,453 g:34|0
Salsa|Búfalo|Clásica|150 g:19|0
Salsa Inglesa|Crosse Blackwell||145 ml:37|0
Salsa Tipo Maggi|Maggi|Jugo,Soya|100 ml:41,200 ml:69|0
Chiles Jalapeños|La Costeña|Enteros,Rajas|220 g:16,380 g:24|0
Chiles Chipotles|La Costeña||105 g:17,199 g:29|0
Chiles Chipotles|San Marcos||100 g:16,215 g:29|0
Elote en Grano|Del Monte||225 g:17,400 g:26|0
Elote en Grano|Herdez||220 g:16|0
Chícharos|Herdez||215 g:15,400 g:23|0
Puré de Tomate|Del Fuerte||210 g:8,345 g:12,1 kg:31|0
Puré de Tomate|La Costeña||210 g:7.5|0
Sopa de Pasta|La Moderna|Fideo,Codo,Estrella,Letras,Munición|200 g:9.5|0
Spaghetti|La Moderna||200 g:10|0
Spaghetti|Barilla||200 g:18,500 g:39|0
Sopa Instantánea|Maruchan|Camarón,Pollo,Res,Camarón Habanero|64 g:16|0
Sopa Instantánea|Nissin|Camarón,Pollo,Res|64 g:15|0
Caldo de Pollo|Knorr||88 g:27,100 g:29|0
Consomé|Rosa Blanca|Pollo|100 g:19|0
Mole|Doña María|Poblano,Verde|235 g:52|0
Mermelada|McCormick|Fresa,Zarzamora,Piña|270 g:42,350 g:51|0
Miel de Abeja|Carlota||300 g:79,500 g:119|0
Cajeta|Coronado|Quemada,Envinada|370 g:69|0
Crema de Cacahuate|Aladino|Cremosa,Crujiente|425 g:69|0
Crema de Avellana|Nutella||350 g:109,650 g:179|8
Café Soluble|Nescafé|Clásico,Decaf,Taster Choice|42 g:43,120 g:97,225 g:165|0
Café Soluble|Legal||180 g:66|0
Café Molido|Garat|Americano,Espresso|454 g:149|0
Té|McCormick|Manzanilla,Limón,Hierbabuena,Verde|25 pz:31|0
Sustituto de Crema|Coffee Mate|,Light|160 g:33,435 g:72|0
Gelatina en Polvo|DGari|Fresa,Limón,Uva,Piña|120 g:15|0
Gelatina en Polvo|Jello|Fresa,Limón|25 g:17|0
Flan en Polvo|DGari|Vainilla,Cajeta|120 g:17|0
Polvo para Agua|Tang|Naranja,Jamaica,Limón,Horchata|13 g:6|8
Polvo para Agua|Zuko|Naranja,Jamaica,Tamarindo|13 g:5|8
Jamón de Pavo|FUD|,Virginia|200 g:39,290 g:55|0
Jamón de Pierna|San Rafael||200 g:69|0
Jamón Virginia|Kir||250 g:47|0
Salchicha de Pavo|FUD||266 g:33,500 g:52|0
Salchicha Viena|FUD||500 g:46|0
Salchicha|Chimex|Pavo|500 g:39|0
Chorizo|Kir|Cerdo|200 g:33|0
Tocino|Kir|Ahumado|250 g:69|0
Tocino|Oscar Mayer|Ahumado|225 g:92|0
Nuggets de Pollo|Bachoco||400 g:75,700 g:119|0
Nuggets de Pollo|Pilgrims||400 g:73|0
Papas Congeladas|McCain|Corte Recto,Onduladas|550 g:52,1 kg:85|0
Helado|Holanda|Vainilla,Chocolate,Fresa,Napolitano|1 L:69|8
Pizza Congelada|Digiorno|Pepperoni,Suprema|760 g:169|0
Cerveza|Corona|Extra,Light|355 ml:21,473 ml:27,940 ml:39,6x355 ml:112|16
Cerveza|Victoria||355 ml:20,473 ml:27,940 ml:39,6x355 ml:109|16
Cerveza|Modelo|Especial,Negra|355 ml:23,473 ml:30,6x355 ml:124|16
Cerveza|Tecate|Original,Light|355 ml:19,473 ml:25,12x355 ml:199|16
Cerveza|Heineken|,0.0|355 ml:24,6x355 ml:133|16
Tequila|José Cuervo|Especial,Tradicional|375 ml:139,695 ml:239|16
Tequila|Cazadores|Reposado|700 ml:329|16
Ron|Bacardí|Blanco,Añejo|375 ml:119,750 ml:209|16
Detergente en Polvo|Ariel|,Con Downy|250 g:15,500 g:26,850 g:43,2 kg:92,4 kg:178|16
Detergente en Polvo|Roma||250 g:12,500 g:22,1 kg:42,5 kg:199|16
Detergente en Polvo|Foca||250 g:12,500 g:21,1 kg:40|16
Detergente en Polvo|Ace|,Naturals|250 g:13,850 g:39,3 kg:123|16
Detergente Líquido|Persil|,Color|1 L:59,3 L:159,4.65 L:229|16
Detergente Líquido|Ariel|,Color|800 ml:52,2.8 L:159|16
Detergente Líquido|Más|Color,Oscura,Bebé|830 ml:39,1.83 L:79,4.65 L:189|16
Suavizante|Suavitel|Primaveral,Aroma de Sol,Momentos Mágicos|450 ml:16,850 ml:27,3 L:89|16
Suavizante|Downy|Libre Enjuague,Brisa Fresca|360 ml:22,800 ml:39,2.6 L:115|16
Suavizante|Ensueño|Primaveral,Bebé|850 ml:25,3 L:81|16
Blanqueador|Cloralex||250 ml:9,500 ml:13,950 ml:21,2 L:36,3.75 L:62|16
Blanqueador|Clorox||500 ml:14,930 ml:23,3.8 L:69|16
Limpiador|Fabuloso|Lavanda,Mar Fresco,Pasión de Frutas|500 ml:16,1 L:27,2 L:49,5 L:112|16
Limpiador|Pinol||250 ml:14,828 ml:28,2 L:58,5.1 L:125|16
Lavatrastes Líquido|Salvo|Limón,Lavanda|300 ml:21,500 ml:33,750 ml:47,1.4 L:79|16
Lavatrastes Líquido|Axion|Limón,Toque de Crema|400 ml:25,640 ml:38|16
Jabón de Lavandería|Zote|Rosa,Blanco|200 g:14,400 g:25|16
Jabón de Tocador|Palmolive|Aloe y Oliva,Coco,Avena|120 g:16,4x120 g:59|16
Jabón de Tocador|Dove|Original,Pepino|90 g:24,135 g:35|16
Jabón de Tocador|Escudo|Antibacterial,Fresh|150 g:18|16
Shampoo|Head & Shoulders|Limpieza Renovadora,Manzana,2 en 1|180 ml:48,375 ml:82,650 ml:129|16
Shampoo|Pantene|Restauración,Liso Extremo,Rizos Definidos|200 ml:45,400 ml:79,700 ml:125|16
Shampoo|Savilé|Aguacate,Biotina,Keratina|180 ml:21,700 ml:49|16
Shampoo|Caprice|Manzana,Biotina|200 ml:19,750 ml:42|16
Acondicionador|Pantene|Restauración,Liso Extremo|200 ml:47,400 ml:82|16
Crema Corporal|Nivea|Milk,Aclarado Natural|220 ml:53,400 ml:83|16
Crema Corporal|Lubriderm|Reparación Intensiva,Piel Normal|200 ml:69,400 ml:115|16
Desodorante|Rexona|Women Powder,Men V8|45 g:42,150 ml:62|16
Desodorante|Axe|Dark Temptation,Apollo|150 ml:65|16
Desodorante|Obao|Frescura Floral,Men Classic|65 g:33,150 ml:49|16
Pasta Dental|Colgate|Total 12,Triple Acción,Max White|50 ml:22,75 ml:36,100 ml:49,150 ml:69|16
Pasta Dental|Crest|Complete,3D White|75 ml:35,100 ml:46|16
Cepillo Dental|Oral-B|Medio,Suave|1 pz:29,2 pz:52|16
Enjuague Bucal|Listerine|Cool Mint,Zero,Cuidado Total|250 ml:49,500 ml:85,1 L:139|16
Papel Higiénico|Pétalo||4 pz:25,12 pz:76|16
Papel Higiénico|Suavel||4 pz:23,12 pz:69,18 pz:99|16
Papel Higiénico|Regio|Luxury Almond,Rinde Más|4 pz:33,12 pz:98|16
Papel Higiénico|Charmin||4 pz:29,12 pz:85|16
Servilletas|Pétalo||100 pz:15,220 pz:27,450 pz:49|16
Servilletas|Kleenex||100 pz:17|16
Toallas de Cocina|Kleenex||1 pz:25,3 pz:69|16
Pañuelos|Kleenex||90 pz:29|16
Toallas Femeninas|Saba|Con Alas,Sin Alas|10 pz:29,14 pz:39|0
Toallas Femeninas|Kotex|Con Alas,Nocturna|8 pz:27,10 pz:31|0
Pañal|Huggies|Etapa 1,Etapa 2,Etapa 3,Etapa 4,Etapa 5|40 pz:239|16
Pañal|KleenBebé|Chico,Mediano,Grande,Jumbo|14 pz:69,40 pz:182|16
Toallitas Húmedas|Huggies||80 pz:46|16
Toallitas Húmedas|KleenBebé||80 pz:33|16
Rastrillo|Gillette|Prestobarba 3,Prestobarba Ultragrip|2 pz:49,4 pz:89|16
Insecticida|Raid|Casa y Jardín,Mata Cucarachas|400 ml:69|16
Aromatizante|Glade|Lavanda,Manzana Canela|345 ml:42|16
Aromatizante|Air Wick|Lavanda|345 ml:44|16
Croquetas|Pedigree|Adulto,Cachorro|2 kg:125,4 kg:229|16
Croquetas|Dog Chow|Adulto,Cachorro|2 kg:142,4 kg:269|16
Alimento para Gato|Whiskas|Pescado,Res|85 g:13,1.5 kg:129|16
Alimento para Gato|Cat Chow|Adulto,Gatitos|1.5 kg:149|16
Pilas|Duracell|AA,AAA|2 pz:62,4 pz:109|16
Veladora|Limonera||1 pz:21|16
Cerillos|Clásicos||50 pz:5|16
Bolsa para Basura|Great Value|Grande,Mediana,Jumbo|10 pz:29,20 pz:49|16
Papel Aluminio|Reynolds||7 m:32,20 m:69|16
Paracetamol|Tempra|500 mg|10 pz:45,20 pz:69|0
Paracetamol|Tylenol|500 mg|10 pz:52,20 pz:85|0
Paracetamol|Similares|500 mg|10 pz:15,20 pz:25|0
Ibuprofeno|Advil|200 mg,400 mg|10 pz:59,24 pz:115|0
Ibuprofeno|Similares|400 mg|10 pz:29|0
Ácido Acetilsalicílico|Aspirina|500 mg|40 pz:62,100 pz:119|0
Antiácido|Melox|Plus Menta,Plus Cereza|360 ml:119|0
Antiácido|Pepto-Bismol||118 ml:72,236 ml:115|0
Antigripal|Tabcin|Noche,Active|12 pz:69|0
Suero Oral|Pedialyte|Fresa,Coco,Uva|500 ml:42|0
Alcohol|Protec||250 ml:28,500 ml:42,1 L:69|16
Curitas|Band-Aid|Transparentes,Tela|20 pz:36|16
Fórmula Infantil|Nan|1,2,3|360 g:199,800 g:409|0
Fórmula Infantil|Enfamil|1,2|375 g:219,800 g:449|0
Papilla|Gerber|Manzana,Pera,Mango,Plátano|100 g:15,113 g:16|0
`

/** Frutas, verduras y carnes a granel: el precio es por kilo. */
const GRANEL = `
Jitomate Saladet:47.89,Jitomate Bola:52,Cebolla Blanca:28,Cebolla Morada:39,Papa Blanca:34,Papa Alfa:39,Zanahoria:18,Limón con Semilla:32,Limón sin Semilla:36,Limón Persa:29
Plátano Chiapas:24,Plátano Macho:32,Manzana Golden:49,Manzana Gala:58,Manzana Roja:55,Naranja Valencia:22,Toronja:29,Mango Ataulfo:55,Mango Manila:48,Papaya Maradol:33
Guayaba:42,Uva Verde:89,Uva Roja:85,Pera de Anjou:59,Durazno:79,Mandarina:28,Sandía:16,Melón Chino:29,Piña Miel:24,Fresa:85
Aguacate Hass:69,Calabacita Italiana:29,Chayote:26,Chile Serrano:49,Chile Jalapeño:42,Chile Poblano:55,Pepino:22,Brócoli:39,Coliflor:42,Ejote:48
Tomate Verde:29,Nopal:32,Ajo:120,Camote:34,Betabel:26,Jícama:22,Pimiento Rojo:69,Pimiento Verde:49,Champiñón:119,Chile Guajillo:169
Bistec de Res:199,Molida de Res:169,Molida de Cerdo:129,Chuleta de Cerdo:119,Chuleta Ahumada:139,Pechuga de Pollo:139,Pechuga sin Hueso:169,Pierna de Pollo:69,Muslo de Pollo:72,Costilla de Cerdo:135
Arrachera Marinada:299,Milanesa de Res:209,Milanesa de Pollo:165,Lomo de Cerdo:145,Chorizo a Granel:119,Queso Oaxaca a Granel:169,Queso Panela a Granel:149,Queso Fresco a Granel:139,Jamón de Pavo a Granel:119,Tilapia Filete:149
Tortilla de Maíz:24,Frijol Negro a Granel:38,Frijol Peruano a Granel:49,Frijol Flor de Mayo a Granel:45,Arroz a Granel:28,Azúcar a Granel:29,Lenteja a Granel:35,Croqueta a Granel:42,Cacahuate a Granel:89,Pepita a Granel:189
`

export type Impuesto = '0' | '16' | '8' | 'R'

export interface Producto {
    /** La respuesta correcta: dos renglones son el mismo producto solo si coincide. */
    id: string
    tipo: string
    marca: string
    variedad: string
    tam: string
    precio: number
    impuesto: Impuesto
    granel: boolean
}

export const PRODUCTOS: Producto[] = [
    ...LINEAS.trim()
        .split('\n')
        .flatMap((linea) => {
            const [tipo, marca, variedades, tams, impuesto] = linea.split('|')
            return variedades.split(',').flatMap((variedad) =>
                tams.split(',').map((par) => {
                    const [tam, precio] = par.split(':')
                    return {
                        id: [tipo, marca, variedad, tam].join('|'),
                        tipo,
                        marca,
                        variedad,
                        tam,
                        precio: Number(precio),
                        impuesto: impuesto as Impuesto,
                        granel: false,
                    }
                }),
            )
        }),
    ...GRANEL.trim()
        .split(/[\n,]/)
        .map((par) => {
            const [nombre, precio] = par.split(':')
            return {
                id: `granel|${nombre}`,
                tipo: nombre,
                marca: '',
                variedad: '',
                tam: '',
                precio: Number(precio),
                impuesto: '0' as Impuesto,
                granel: true,
            }
        }),
]

export type Formato = 'walmart' | 'soriana' | 'oxxo' | 'farmacia' | 'tiendita'

export interface Tienda {
    /** La respuesta correcta: la cadena, o el nombre si no es de cadena. */
    cadena: string
    /** Cómo sale impresa. */
    impresa: string[]
    formato: Formato
    /** Contra el precio base. */
    nivel: number
}

const cadena = (nombre: string, formato: Formato, nivel: number, impresas: string[][]): Tienda[] =>
    impresas.map((impresa) => ({ cadena: nombre, impresa, formato, nivel }))

/** 40 tiendas: sucursales de cadena, independientes, y encabezados con la razón social. */
export const TIENDAS: Tienda[] = [
    ...cadena('Walmart', 'walmart', 1, [
        ['WALMART', 'NUEVA WAL MART DE MEXICO S DE RL DE CV'],
        ['WALMART SUPERCENTER', 'SUC. CULIACAN TRES RIOS'],
        ['Walmart Express', 'UNIDAD INSURGENTES'],
        ['WAL-MART', 'NWM9709244W4'],
    ]),
    ...cadena('Bodega Aurrera', 'walmart', 0.94, [
        ['BODEGA AURRERA', 'NUEVA WAL MART DE MEXICO S DE RL DE CV'],
        ['MI BODEGA AURRERA', 'UNIDAD GUAMUCHIL'],
        ['BODEGA AURRERA EXPRESS', 'SUC. LOMAS'],
        ['AURRERA', 'NWM9709244W4'],
    ]),
    ...cadena('Soriana', 'soriana', 0.99, [
        ['SORIANA HIPER', 'TIENDAS SORIANA SA DE CV'],
        ['SORIANA SUPER', 'SUC. PLAZA NORTE'],
        ['MERCADO SORIANA', 'TSO991022PB6'],
    ]),
    ...cadena('Chedraui', 'soriana', 0.97, [
        ['CHEDRAUI', 'TIENDAS CHEDRAUI SA DE CV'],
        ['CHEDRAUI SELECTO', 'SUC. ANIMAS'],
        ['SUPER CHEDRAUI', 'TCH850701RM1'],
    ]),
    ...cadena('Ley', 'soriana', 0.98, [
        ['CASA LEY', 'CASA LEY SAPI DE CV'],
        ['SUPER LEY', 'SUC. AEROPUERTO'],
        ['LEY EXPRESS', 'CLE810525EA1'],
    ]),
    ...cadena('Oxxo', 'oxxo', 1.15, [
        ['OXXO', 'CADENA COMERCIAL OXXO SA DE CV'],
        ['OXXO', 'TIENDA MALECON MZT'],
        ['CADENA COMERCIAL OXXO', 'CCO8605231N4'],
        ['OXXO', 'SUC. CENTRO'],
    ]),
    ...cadena('Farmacias Guadalajara', 'farmacia', 1.04, [
        ['FARMACIAS GUADALAJARA', 'FARMACIA GUADALAJARA SA DE CV'],
        ['SUPER FARMACIA GUADALAJARA', 'SUC. JUAREZ'],
    ]),
    ...cadena('Farmacias del Ahorro', 'farmacia', 1.06, [['FARMACIAS DEL AHORRO', 'SUC. CENTRO']]),
    ...cadena('Farmacias Similares', 'farmacia', 0.95, [['FARMACIAS SIMILARES', 'SUC. OBREGON']]),
    ...cadena('HEB', 'soriana', 1.03, [['H-E-B', 'SUPERMERCADOS INTERNACIONALES HEB SA DE CV']]),
    ...cadena('Farmacias Benavides', 'farmacia', 1.05, [['FARMACIAS BENAVIDES', 'SUC. TEC']]),
    ...(
        [
            ['Abarrotes Doña Lupe', 'CALLE HIDALGO 12'],
            ['Abarrotes La Esquina', 'COL. CENTRO'],
            ['Abarrotes El Güero', 'AV JUAREZ 45'],
            ['Miscelánea Rosita', 'COL. BENITO JUAREZ'],
            ['Minisuper El Paso', 'KM 4 CARRETERA NORTE'],
            ['Tienda San José', 'CALLE 5 DE MAYO'],
            ['Super Martinez', 'BLVD PRINCIPAL 200'],
            ['Frutería El Campo', 'MERCADO LOCAL 14'],
            ['Carnicería Los Compadres', 'MERCADO LOCAL 3'],
            ['Mercado Las Flores', 'LOCAL 22'],
            ['Abarrotes Sinaloa', 'COL. INDUSTRIAL'],
            ['Panadería La Espiga', 'CALLE MORELOS 8'],
            ['Comercial Ramírez', 'CALLE ZARAGOZA 77'],
        ] as const
    ).map(([nombre, seña], i): Tienda => ({
        cadena: nombre,
        impresa: [nombre.toUpperCase(), seña],
        formato: 'tiendita',
        nivel: 1.02 + (i % 5) * 0.03,
    })),
]
