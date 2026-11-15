update service_categories
   set is_active = false
 where lower(name) in ('cerrajero', 'fumigador', 'herrero', 'jardinero', 'techista', 'técnico de aire acondicionado');
