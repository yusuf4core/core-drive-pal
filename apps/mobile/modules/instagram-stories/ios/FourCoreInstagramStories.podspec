Pod::Spec.new do |s|
  s.name           = 'FourCoreInstagramStories'
  s.version        = '1.0.0'
  s.summary        = '4Core InstagramStories module'
  s.author         = '4Core'
  s.homepage       = 'https://4corefuel.com'
  s.license        = 'Proprietary'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
