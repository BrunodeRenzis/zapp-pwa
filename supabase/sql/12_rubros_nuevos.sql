update service_categories c
   set is_active = true
  from (values
    ('Cerrajero'), ('Fumigador'), ('Herrero'), ('Jardinero'), ('Techista'), ('Técnico de aire acondicionado')
  ) as nuevo(name)
 where lower(c.name) = lower(nuevo.name);

insert into service_categories (name, description, is_active)
select nuevo.name, nuevo.description, true
  from (values
    ('Cerrajero',                     'Aperturas, cambio de cerraduras y copias de llaves'),
    ('Fumigador',                     'Control de plagas e insectos'),
    ('Herrero',                       'Rejas, portones y estructuras metálicas'),
    ('Jardinero',                     'Corte de pasto, poda y mantenimiento de jardines'),
    ('Techista',                      'Reparación e impermeabilización de techos'),
    ('Técnico de aire acondicionado', 'Instalación, carga de gas y service de equipos')
  ) as nuevo(name, description)
 where not exists (
   select 1 from service_categories c where lower(c.name) = lower(nuevo.name)
 );
